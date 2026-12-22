import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { assignedIds, seesProject } from "@/lib/data/people";
import { hideMoneyFields } from "@/lib/construction/office-money";
import { ratesVisible } from "@/lib/data/site-access";
import { fail, officeRead, officeWrite } from "@/lib/data/registers";
import type { Json, StockItemRow, StockLocationRow, StockMoveLineRow, StockMoveRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Signed = { location_id: string; item_id: string; qty: number; value: number };

function applyMove(rows: Signed[], move: StockMoveRow, line: StockMoveLineRow) {
  const qty = Number(line.qty) || 0;
  const value = qty * (Number(line.unit_cost) || 0);
  if (move.kind === "nhap" || move.kind === "tra") rows.push({ location_id: move.location_id, item_id: line.item_id, qty, value });
  if (move.kind === "xuat") rows.push({ location_id: move.location_id, item_id: line.item_id, qty: -qty, value: -value });
  if (move.kind === "chuyen") {
    rows.push({ location_id: move.location_id, item_id: line.item_id, qty: -qty, value: -value });
    if (move.to_location_id) rows.push({ location_id: move.to_location_id, item_id: line.item_id, qty, value });
  }
}

export async function GET() {
  const gate = await officeRead();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const [locations, items, moves, lines, suppliers, projects, tasks, workers, machines] = await Promise.all([
      gate.supabase.from("stock_locations").select("*").order("code"),
      gate.supabase.from("stock_items").select("*").order("code"),
      gate.supabase.from("stock_moves").select("id, code, kind, status, move_date, location_id, to_location_id, supplier_id, project_id, task_id, receiver_worker_id, receiver_name").order("move_date", { ascending: false }),
      gate.supabase.from("stock_move_lines").select("id, move_id, item_id, qty, unit_cost"),
      gate.supabase.from("suppliers").select("id, name").order("name"),
      gate.supabase.from("projects").select("id, code, name").order("name"),
      gate.supabase.from("tasks").select("id, project_id, code, subject").order("code"),
      gate.supabase.from("workers").select("id, full_name").order("full_name"),
      gate.supabase.from("equipment").select("id, code, name, kind, status, project_id").order("code"),
    ]);
    for (const result of [locations, items, moves, lines]) {
      if (result.error) return jsonError(result.error.message, 400);
    }
    const placeOf = new Map(((locations.data || []) as StockLocationRow[]).map((row) => [row.id, row]));
    const itemOf = new Map(((items.data || []) as StockItemRow[]).map((row) => [row.id, row]));
    const everyMove = new Map(((moves.data || []) as StockMoveRow[]).map((row) => [row.id, row]));
    const moveOf = new Map(((moves.data || []) as StockMoveRow[]).slice(0, 60).map((row) => [row.id, row]));
    const signed: Signed[] = [];
    for (const line of (lines.data || []) as StockMoveLineRow[]) {
      const move = everyMove.get(line.move_id);
      if (move && move.status !== "draft" && move.status !== "void") applyMove(signed, move, line);
    }
    const balance = new Map<string, { qty: number; value: number }>();
    for (const row of signed) {
      const key = `${row.location_id}:${row.item_id}`;
      const current = balance.get(key) || { qty: 0, value: 0 };
      current.qty += row.qty;
      current.value += row.value;
      balance.set(key, current);
    }
    const supplierOf = new Map(((suppliers.data || []) as { id: string; name: string }[]).map((row) => [row.id, row.name]));
    const scope = await assignedIds(gate.supabase, gate.user.id);
    const showRates = await ratesVisible(gate.supabase, gate.user.id);
    const projectRows = ((projects.data || []) as { id: string; code: string; name: string }[]).filter((row) => seesProject(scope, row.id));
    const projectOf = new Map(projectRows.map((row) => [row.id, row]));
    const taskRows = ((tasks.data || []) as { id: string; project_id: string; code: string; subject: string }[]).filter((row) => seesProject(scope, row.project_id));
    const taskOf = new Map(taskRows.map((row) => [row.id, row.subject]));
    const workerOf = new Map(((workers.data || []) as { id: string; full_name: string }[]).map((row) => [row.id, row.full_name]));
    let receiptMoney = 0;
    for (const line of (lines.data || []) as StockMoveLineRow[]) {
      const move = everyMove.get(line.move_id);
      if (move?.kind === "nhap" && move.status !== "draft") receiptMoney += Number(line.qty) * Number(line.unit_cost);
    }
    const journal = ((lines.data || []) as StockMoveLineRow[])
      .filter((line) => {
        const move = moveOf.get(line.move_id);
        return Boolean(move) && seesProject(scope, move?.project_id);
      })
      .map((line) => {
        const move = moveOf.get(line.move_id)!;
        const amount = Number(line.qty) * Number(line.unit_cost);
        return hideMoneyFields({
          id: line.id,
          move_id: move.id,
          status: move.status || "posted",
          code: move.code,
          kind: move.kind,
          move_date: move.move_date,
          item: itemOf.get(line.item_id)?.name || "",
          unit: itemOf.get(line.item_id)?.unit || "",
          qty: Number(line.qty),
          unit_cost: Number(line.unit_cost),
          amount,
          place: placeOf.get(move.location_id)?.code || "",
          destination: move.to_location_id ? placeOf.get(move.to_location_id)?.code || "" : "",
          supplier: move.supplier_id ? supplierOf.get(move.supplier_id) || "" : "",
          project: move.project_id ? projectOf.get(move.project_id)?.code || "" : "",
          task: move.task_id ? taskOf.get(move.task_id) || "" : "",
          receiver: move.receiver_worker_id ? workerOf.get(move.receiver_worker_id) || move.receiver_name || "" : move.receiver_name || "",
        }, ["unit_cost", "amount"], showRates);
      });
    return NextResponse.json({
      locations: locations.data || [],
      items: items.data || [],
      suppliers: suppliers.data || [],
      projects: projectRows,
      tasks: taskRows.map((row) => ({
        ...row,
        project_code: projectOf.get(row.project_id)?.code || "",
      })),
      workers: workers.data || [],
      balances: [...balance.entries()].map(([key, row]) => {
        const [locationId, itemId] = key.split(":");
        return {
          location_id: locationId,
          item_id: itemId,
          place: placeOf.get(locationId)?.code || "",
          place_name: placeOf.get(locationId)?.name || "",
          item: itemOf.get(itemId)?.name || "",
          item_kind: itemOf.get(itemId)?.kind || "",
          unit: itemOf.get(itemId)?.unit || "",
          qty: row.qty,
          value: showRates ? row.value : 0,
        };
      }).filter((row) => Math.abs(row.qty) > 0.0001),
      journal,
      receipt_money: showRates ? receiptMoney : 0,
      ratesHidden: !showRates,
      equipment: ((machines.error ? [] : machines.data) || []).map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        kind: row.kind || "",
        status: row.status,
        project_id: row.project_id || "",
        project_code: row.project_id ? projectOf.get(row.project_id)?.code || "" : "",
      })),
    });
  } catch (err) {
    return fail(err, "Không tải được kho.");
  }
}

export async function POST(request: Request) {
  const gate = await officeWrite();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (body?.kind === "location") {
      const code = String(body.code || "").trim();
      const name = String(body.name || "").trim();
      if (!code || !name) return jsonError("Nhập mã và tên địa điểm.", 400);
      const inserted = await gate.supabase.from("stock_locations").insert({
        code,
        name,
        kind: body.place_kind === "cong_truong" ? "cong_truong" : "kho",
        note: String(body.note || "").trim() || null,
      }).select("id").single();
      if (inserted.error) return jsonError(inserted.error.message.includes("duplicate") ? "Mã địa điểm đã có." : inserted.error.message, 400);
      return NextResponse.json(inserted.data);
    }
    if (body?.kind === "item") {
      const code = String(body.code || "").trim();
      const name = String(body.name || "").trim();
      const unit = String(body.unit || "").trim();
      if (!code || !name || !unit) return jsonError("Nhập mã, tên và đơn vị.", 400);
      const inserted = await gate.supabase.from("stock_items").insert({
        code,
        name,
        unit,
        kind: body.item_kind === "cong_cu" ? "cong_cu" : "vat_lieu",
        material_price_id: body.material_price_id ? String(body.material_price_id) : null,
      }).select("id").single();
      if (inserted.error) return jsonError(inserted.error.message.includes("duplicate") ? "Mã hàng đã có." : inserted.error.message, 400);
      return NextResponse.json(inserted.data);
    }
    if (body?.kind === "void_move") {
      const id = String(body.id || "");
      if (!id) return jsonError("Thiếu phiếu kho.", 400);
      const voided = await gate.supabase.rpc("void_stock_move", { p_id: id });
      if (voided.error) return jsonError(voided.error.message, 400);
      return NextResponse.json({ id: voided.data });
    }
    if (body?.kind === "post_move") {
      const id = String(body.id || "");
      if (!id) return jsonError("Thiếu phiếu kho.", 400);
      const confirmed = await gate.supabase.rpc("confirm_stock_move", { p_id: id });
      if (confirmed.error) return jsonError(confirmed.error.message, 400);
      return NextResponse.json({ id: confirmed.data });
    }
    const lines = Array.isArray(body?.lines) ? body.lines : [];
    const stockProject = String(body?.project_id || "");
    if (stockProject) {
      const scope = await assignedIds(gate.supabase, gate.user.id);
      if (!seesProject(scope, stockProject)) return jsonError("Bạn không được ghi kho cho công trình này.", 403);
    }
    if (body?.move_kind === "tra") {
      const returned = await gate.supabase.rpc("save_stock_return", {
        p_body: {
          location_id: String(body.location_id || ""),
          project_id: String(body.project_id || ""),
          move_date: String(body.move_date || ""),
          note: String(body.note || ""),
          lines,
        } as Json,
      });
      if (returned.error) return jsonError(returned.error.message, 400);
      return NextResponse.json({ id: returned.data });
    }
    if (body?.kind === "equipment") {
      const code = String(body.code || "").trim();
      const name = String(body.name || "").trim();
      if (!code || !name) return jsonError("Nhập mã và tên thiết bị.", 400);
      const projectId = String(body.project_id || "");
      if (projectId) {
        const scope = await assignedIds(gate.supabase, gate.user.id);
        if (!seesProject(scope, projectId)) return jsonError("Bạn không được gắn thiết bị vào công trình này.", 403);
      }
      const status = ["Sẵn sàng", "Đang dùng", "Bảo dưỡng", "Hỏng"].includes(String(body.status)) ? String(body.status) : "Sẵn sàng";
      const inserted = await gate.supabase.from("equipment").insert({
        code,
        name,
        kind: String(body.equipment_kind || "").trim() || null,
        status,
        project_id: projectId || null,
      }).select("id").single();
      if (inserted.error) return jsonError(/duplicate/i.test(inserted.error.message) ? "Mã thiết bị đã có." : inserted.error.message, 400);
      return NextResponse.json(inserted.data);
    }
    if (body?.kind === "equipment_place") {
      const id = String(body.id || "");
      if (!id) return jsonError("Chọn thiết bị.", 400);
      const projectId = String(body.project_id || "");
      if (projectId) {
        const scope = await assignedIds(gate.supabase, gate.user.id);
        if (!seesProject(scope, projectId)) return jsonError("Bạn không được gắn thiết bị vào công trình này.", 403);
      }
      const status = ["Sẵn sàng", "Đang dùng", "Bảo dưỡng", "Hỏng"].includes(String(body.status)) ? String(body.status) : "Sẵn sàng";
      const updated = await gate.supabase.from("equipment").update({
        status,
        project_id: projectId || null,
        kind: String(body.equipment_kind || "").trim() || null,
      }).eq("id", id).select("id");
      if (updated.error) return jsonError(updated.error.message, 400);
      if (!updated.data?.length) return jsonError("Không sửa được thiết bị. Chạy file SQL thiết bị trên Supabase.", 400);
      return NextResponse.json(updated.data[0]);
    }
    const invoice = String(body?.invoice_no || "").trim();
    const note = [invoice ? `HĐ ${invoice}` : "", String(body?.note || "").trim()].filter(Boolean).join(". ");
    const posted = await gate.supabase.rpc("post_stock_move", {
      p_body: {
        status: String(body?.move_kind || "") === "nhap" ? "posted" : "draft",
        kind: String(body?.move_kind || ""),
        location_id: String(body?.location_id || ""),
        to_location_id: String(body?.to_location_id || ""),
        supplier_id: String(body?.supplier_id || ""),
        project_id: String(body?.project_id || ""),
        task_id: String(body?.task_id || ""),
        receiver_worker_id: String(body?.receiver_worker_id || ""),
        receiver_name: String(body?.receiver_name || ""),
        move_date: String(body?.move_date || ""),
        note,
        lines,
      } as Json,
    });
    if (posted.error) return jsonError(posted.error.message, 400);
    return NextResponse.json({ id: posted.data });
  } catch (err) {
    return fail(err, "Không ghi được kho.");
  }
}
