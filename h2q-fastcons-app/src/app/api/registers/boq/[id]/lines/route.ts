import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { ESTIMATE_TEMPLATES, isSectionCode } from "@/lib/construction/estimate-templates";
import { asQuoteLines } from "@/lib/construction/client-quote";
import { parseQuantity, sheetsLocked, sharedWorkNames } from "@/lib/construction/rules";
import { jsonError } from "@/lib/data/field";
import { requireAdmin } from "@/lib/data/people";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };
type Line = { id: string; code: string; description: string; unit: string | null; planned_qty: number; rate: number };

function money(qty: number, rate: number) {
  return Math.round(qty * rate);
}

async function headerOf(supabase: NonNullable<Awaited<ReturnType<typeof requireAdmin>>["supabase"]>, id: string) {
  const found = await supabase.from("boq_headers").select("id, project_id, code, title, status").eq("id", id).maybeSingle();
  if (found.error) throw new Error(found.error.message);
  return found.data as { id: string; project_id: string; code: string; title: string; status: string } | null;
}

async function linesOf(supabase: NonNullable<Awaited<ReturnType<typeof requireAdmin>>["supabase"]>, id: string) {
  const items = await supabase.from("boq_items").select("id, code, description, unit, planned_qty, rate").eq("boq_id", id).order("code");
  if (items.error) throw new Error(items.error.message);
  return (items.data || []) as Line[];
}

function sheetRows(lines: Line[]) {
  return lines.map((line) => ({
    Muc: isSectionCode(line.code) ? line.description : "",
    Ma: line.code,
    Noi_dung: isSectionCode(line.code) ? "" : line.description,
    Don_vi: line.unit || "",
    Khoi_luong: Number(line.planned_qty) || 0,
    Don_gia: Math.round(Number(line.rate) || 0),
    Thanh_tien: money(Number(line.planned_qty) || 0, Number(line.rate) || 0),
  }));
}

export async function GET(request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;
  try {
    const header = await headerOf(gate.supabase, id);
    if (!header) return jsonError("Không tìm thấy dự toán.", 404);
    const lines = await linesOf(gate.supabase, id);
    const state = await gate.supabase.from("projects").select("status, gate").eq("id", header.project_id).maybeSingle();
    const sheet = (state.data || {}) as { status?: string; gate?: string };
    const quotes = await gate.supabase.from("client_quotes").select("lines").eq("project_id", header.project_id);
    const quoteNames = ((quotes.data || []) as { lines: unknown }[]).flatMap((row) => asQuoteLines(row.lines).filter((line) => line.kind === "item").map((line) => line.description));
    const surveys = await gate.supabase.from("surveys").select("id").eq("project_id", header.project_id);
    const surveyIds = ((surveys.data || []) as { id: string }[]).map((row) => row.id);
    if (surveyIds.length) {
      const packs = await gate.supabase.from("customer_quotes").select("id").in("survey_id", surveyIds);
      const packIds = ((packs.data || []) as { id: string }[]).map((row) => row.id);
      if (packIds.length) {
        const packLines = await gate.supabase.from("customer_quote_lines").select("description").in("quote_id", packIds);
        quoteNames.push(...((packLines.data || []) as { description: string }[]).map((row) => row.description));
      }
    }
    const same = sharedWorkNames(lines.filter((line) => !isSectionCode(line.code)).map((line) => line.description), quoteNames);
    if (new URL(request.url).searchParams.get("format") === "xlsx") {
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(sheetRows(lines)), "Du toan");
      const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename="${header.code}.xlsx"`,
        },
      });
    }
    return NextResponse.json({ header, lines, locked: sheetsLocked(sheet.status, sheet.gate), same });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được dòng dự toán.", 400);
  }
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const header = await headerOf(gate.supabase, id);
    if (!header) return jsonError("Không tìm thấy dự toán.", 404);
    const state = await gate.supabase.from("projects").select("status, gate").eq("id", header.project_id).maybeSingle();
    const sheet = (state.data || {}) as { status?: string; gate?: string };
    if (sheetsLocked(sheet.status, sheet.gate)) return jsonError("Công trình đã chạy, không sửa dự toán.", 400);
    if (header.status !== "Draft" && header.status !== "Submitted") {
      return jsonError("Dự toán đã chốt thì không sửa dòng.", 400);
    }
    const action = String(body?.action || "");
    const existing = await linesOf(gate.supabase, id);

    if (action === "template") {
      const template = ESTIMATE_TEMPLATES.find((item) => item.id === String(body?.template || ""));
      if (!template) return jsonError("Không có mẫu này.", 400);
      const rows = template.sections.flatMap((section) => [
        { code: `${header.code}/${section.code}`, description: section.name, unit: null, planned_qty: 0, rate: 0 },
        ...section.lines.map((line) => ({
          code: `${header.code}/${line.code}`,
          description: line.description,
          unit: line.unit,
          planned_qty: 0,
          rate: 0,
        })),
      ]);
      const fresh = rows.filter((row) => !existing.some((line) => line.code === row.code));
      if (!fresh.length) return jsonError("Mẫu này đã có trong dự toán.", 400);
      const inserted = await gate.supabase.from("boq_items").insert(fresh.map((row) => ({
        project_id: header.project_id,
        boq_id: header.id,
        code: row.code,
        description: row.description,
        unit: row.unit,
        planned_qty: row.planned_qty,
        rate: row.rate,
      })));
      if (inserted.error) return jsonError(inserted.error.message.includes("duplicate") ? "Mã dòng đã có trên công trình." : inserted.error.message, 400);
      return NextResponse.json({ added: fresh.length });
    }

    if (action === "section") {
      const name = String(body?.name || "").trim();
      if (!name) return jsonError("Nhập tên mục.", 400);
      const numbers = existing.map((line) => Number((line.code.split("/").pop() || "").split(".")[0])).filter((value) => Number.isFinite(value));
      const next = String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(2, "0");
      const inserted = await gate.supabase.from("boq_items").insert({
        project_id: header.project_id,
        boq_id: header.id,
        code: `${header.code}/${next}`,
        description: name,
        unit: null,
        planned_qty: 0,
        rate: 0,
      }).select("id").single();
      if (inserted.error) return jsonError(inserted.error.message, 400);
      return NextResponse.json(inserted.data);
    }

    if (action === "line") {
      const section = String(body?.section || "").trim();
      const description = String(body?.description || "").trim();
      if (!section || !description) return jsonError("Chọn mục và nhập nội dung.", 400);
      const siblings = existing.filter((line) => line.code.startsWith(`${section}.`));
      const next = String(siblings.length + 1).padStart(2, "0");
      const qty = parseQuantity(body?.qty);
      const rate = parseQuantity(body?.rate);
      const inserted = await gate.supabase.from("boq_items").insert({
        project_id: header.project_id,
        boq_id: header.id,
        code: `${section}.${next}`,
        description,
        unit: String(body?.unit || "").trim() || null,
        planned_qty: Number.isFinite(qty) ? qty : 0,
        rate: Number.isFinite(rate) ? Math.round(rate) : 0,
      }).select("id").single();
      if (inserted.error) return jsonError(inserted.error.message, 400);
      return NextResponse.json(inserted.data);
    }

    if (action === "save") {
      const itemId = String(body?.item_id || "");
      const qty = parseQuantity(body?.qty);
      const rate = parseQuantity(body?.rate);
      const updated = await gate.supabase.from("boq_items").update({
        description: String(body?.description || "").trim(),
        unit: String(body?.unit || "").trim() || null,
        planned_qty: Number.isFinite(qty) ? qty : 0,
        rate: Number.isFinite(rate) ? Math.round(rate) : 0,
      }).eq("id", itemId).eq("boq_id", header.id);
      if (updated.error) return jsonError(updated.error.message, 400);
      return NextResponse.json({ id: itemId });
    }

    if (action === "delete") {
      const itemId = String(body?.item_id || "");
      const line = existing.find((item) => item.id === itemId);
      if (!line) return jsonError("Không thấy dòng.", 404);
      const doomed = isSectionCode(line.code)
        ? existing.filter((item) => item.code === line.code || item.code.startsWith(`${line.code}.`)).map((item) => item.id)
        : [itemId];
      const removed = await gate.supabase.from("boq_items").delete().in("id", doomed).eq("boq_id", header.id);
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ removed: doomed.length });
    }

    return jsonError("Không rõ việc cần làm.", 400);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không sửa được dự toán.", 400);
  }
}
