import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { assignedIds, requireDuty } from "@/lib/data/people";
import { canBillChange, canBillWithAct, certificateTotals, isCalendarDay, paymentSettlement, remainingAdvance, retentionPercentFor } from "@/lib/construction/rules";
import type { MeasurementRecord, PaymentCertificateRow, PaymentLineRow, ProjectRecord, ScopeChangeRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

async function projectByRef(supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>, ref: string) {
  const byCode = await supabase.from("projects").select("id, code, name").eq("code", ref).maybeSingle();
  if (byCode.error) return { error: byCode.error.message, project: null };
  if (byCode.data) return { error: null, project: byCode.data as Pick<ProjectRecord, "id" | "code" | "name"> };
  const byId = await supabase.from("projects").select("id, code, name").eq("id", ref).maybeSingle();
  if (byId.error) return { error: byId.error.message, project: null };
  return { error: null, project: (byId.data as Pick<ProjectRecord, "id" | "code" | "name"> | null) };
}

export async function GET(request: Request) {
  const gate = await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;
  const ref = new URL(request.url).searchParams.get("projectId") || "";
  if (!ref) return jsonError("Chọn công trình.", 400);
  const found = await projectByRef(gate.supabase, ref);
  if (found.error) return jsonError(found.error, 400);
  if (!found.project) return jsonError("Không tìm thấy công trình.", 404);
  const scope = await assignedIds(gate.supabase, gate.user.id);
  if (scope && !scope.has(found.project.id)) return jsonError("Không tìm thấy công trình.", 404);
  const project = found.project;

  const [slipsRes, changesRes, certsRes, ordersRes] = await Promise.all([
    gate.supabase
      .from("measurements")
      .select("id, slip_code, description, quantity, rate, entry_kind, certified, measurement_date")
      .eq("project_id", project.id)
      .eq("entry_kind", "nghiem_thu")
      .eq("certified", true),
    gate.supabase.from("scope_changes").select("id, code, title, amount, status").eq("project_id", project.id),
    gate.supabase.from("payment_certificates").select("*").eq("project_id", project.id).order("created_at", { ascending: false }),
    gate.supabase.from("work_orders").select("id, code, retention_percent").eq("project_id", project.id).eq("status", "Active"),
  ]);
  if (slipsRes.error) return jsonError(slipsRes.error.message, 400);
  if (changesRes.error) return jsonError(changesRes.error.message, 400);
  if (certsRes.error) return jsonError(certsRes.error.message, 400);

  const certs = (certsRes.data || []) as PaymentCertificateRow[];
  const linesRes = certs.length
    ? await gate.supabase.from("payment_lines").select("*").in(
        "certificate_id",
        certs.map((row) => row.id),
      )
    : { data: [], error: null };
  if (linesRes.error) return jsonError(linesRes.error.message, 400);
  const lines = (linesRes.data || []) as PaymentLineRow[];
  const billedMeasurements = new Set(lines.map((line) => line.measurement_id).filter(Boolean));
  const billedChanges = new Set(lines.map((line) => line.scope_change_id).filter(Boolean));
  const slipIds = ((slipsRes.data || []) as { id: string }[]).map((row) => row.id);
  const [actsRes, advancesRes] = await Promise.all([
    slipIds.length
      ? gate.supabase.from("acceptance_acts").select("measurement_id, result").in("measurement_id", slipIds)
      : Promise.resolve({ data: [], error: null }),
    gate.supabase.from("contract_advances").select("amount").eq("project_id", project.id),
  ]);
  if (actsRes.error) return jsonError(actsRes.error.message, 400);
  if (advancesRes.error) return jsonError(advancesRes.error.message, 400);
  const actOf = new Map(((actsRes.data || []) as { measurement_id: string; result: string }[]).map((row) => [row.measurement_id, row.result]));
  const advanced = ((advancesRes.data || []) as { amount: number }[]).reduce((sum, row) => sum + Number(row.amount), 0);
  const recovered = certs.filter((row) => row.status !== "cancelled").reduce((sum, row) => sum + Number(row.advance_recovery || 0), 0);

  const slips = ((slipsRes.data || []) as Pick<
    MeasurementRecord,
    "id" | "slip_code" | "description" | "quantity" | "rate" | "entry_kind" | "certified" | "measurement_date"
  >[])
    .filter((slip) =>
      canBillWithAct({
        entryKind: "nghiem_thu",
        certified: slip.certified,
        alreadyBilled: billedMeasurements.has(slip.id),
        actResult: actOf.get(slip.id) || null,
      }),
    )
    .map((slip) => {
      const qty = Number(slip.quantity);
      const rate = Number(slip.rate || 0);
      return {
        id: slip.id,
        slipCode: slip.slip_code,
        description: slip.description || slip.slip_code,
        quantity: qty,
        rate,
        amount: Math.round(qty * rate),
        measurementDate: slip.measurement_date,
      };
    });

  const changes = ((changesRes.data || []) as Pick<ScopeChangeRow, "id" | "code" | "title" | "amount" | "status">[])
    .filter((row) => canBillChange(row.status, billedChanges.has(row.id)))
    .map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      amount: Math.round(Number(row.amount)),
    }));

  return NextResponse.json({
    project,
    advanceLeft: remainingAdvance(advanced, recovered),
    slips,
    changes,
    workOrders: ((ordersRes.error ? [] : ordersRes.data) || []) as { id: string; code: string; retention_percent: number }[],
    certificates: certs.map((cert) => ({
      id: cert.id,
      code: cert.code,
      status: cert.status,
      periodFrom: cert.period_from,
      periodTo: cert.period_to,
      retentionPercent: Number(cert.retention_percent),
      gross: Number(cert.gross),
      retentionAmount: Number(cert.retention_amount),
      net: Number(cert.net),
      lines: lines
        .filter((line) => line.certificate_id === cert.id)
        .map((line) => ({
          description: line.description,
          qty: Number(line.qty),
          rate: Number(line.rate),
          amount: Number(line.amount),
          source: line.source,
        })),
    })),
  });
}

export async function POST(request: Request) {
  const gate = await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    amount?: number;
    receivedOn?: string;
    note?: string;
    projectId?: string;
    periodFrom?: string;
    periodTo?: string;
    retentionPercent?: number;
    advanceRecovery?: number;
    workOrderId?: string;
    measurementIds?: string[];
    scopeChangeIds?: string[];
  } | null;
  const ref = String(body?.projectId || "").trim();
  if (body?.action === "advance") {
    if (!ref) return jsonError("Chọn công trình.", 400);
    const receivedOn = String(body.receivedOn || "");
    if (!isCalendarDay(receivedOn)) return jsonError("Ngày nhận tạm ứng không hợp lệ.", 400);
    const amount = Math.round(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) return jsonError("Số tạm ứng phải lớn hơn 0.", 400);
    const foundAdvance = await projectByRef(gate.supabase, ref);
    if (foundAdvance.error) return jsonError(foundAdvance.error, 400);
    if (!foundAdvance.project) return jsonError("Không tìm thấy công trình.", 404);
    const allowedAdvance = await assignedIds(gate.supabase, gate.user.id);
    if (allowedAdvance && !allowedAdvance.has(foundAdvance.project.id)) return jsonError("Không tìm thấy công trình.", 404);
    const saved = await gate.supabase.from("contract_advances").insert({
      project_id: foundAdvance.project.id,
      amount,
      received_on: receivedOn,
      note: String(body.note || "").trim() || null,
    }).select("id").single();
    if (saved.error) return jsonError(saved.error.message, 400);
    return NextResponse.json({ id: (saved.data as { id: string }).id });
  }
  const periodFrom = String(body?.periodFrom || "");
  const periodTo = String(body?.periodTo || "");
  if (!ref) return jsonError("Chọn công trình.", 400);
  if (!isCalendarDay(periodFrom) || !isCalendarDay(periodTo) || periodFrom > periodTo) {
    return jsonError("Kỳ thanh toán không hợp lệ.", 400);
  }
  const found = await projectByRef(gate.supabase, ref);
  if (found.error) return jsonError(found.error, 400);
  if (!found.project) return jsonError("Không tìm thấy công trình.", 404);
  const allowed = await assignedIds(gate.supabase, gate.user.id);
  if (allowed && !allowed.has(found.project.id)) return jsonError("Không tìm thấy công trình.", 404);

  const measurementIds = [...new Set((body?.measurementIds || []).map(String))];
  const scopeChangeIds = [...new Set((body?.scopeChangeIds || []).map(String))];
  const [slipsRes, changesRes, billedRes] = await Promise.all([
    measurementIds.length
      ? gate.supabase
          .from("measurements")
          .select("id, slip_code, description, quantity, rate, entry_kind, certified, project_id")
          .in("id", measurementIds)
      : Promise.resolve({ data: [], error: null }),
    scopeChangeIds.length
      ? gate.supabase.from("scope_changes").select("id, code, title, amount, status, project_id").in("id", scopeChangeIds)
      : Promise.resolve({ data: [], error: null }),
    measurementIds.length
      ? gate.supabase.from("payment_lines").select("measurement_id, scope_change_id").in("measurement_id", measurementIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (slipsRes.error) return jsonError(slipsRes.error.message, 400);
  if (changesRes.error) return jsonError(changesRes.error.message, 400);
  if (billedRes.error) return jsonError(billedRes.error.message, 400);
  const billedChangeRes = scopeChangeIds.length
    ? await gate.supabase.from("payment_lines").select("scope_change_id").in("scope_change_id", scopeChangeIds)
    : { data: [], error: null };
  if (billedChangeRes.error) return jsonError(billedChangeRes.error.message, 400);

  const billedMeasurements = new Set(
    ((billedRes.data || []) as Pick<PaymentLineRow, "measurement_id" | "scope_change_id">[])
      .map((line) => line.measurement_id)
      .filter(Boolean),
  );
  const billedChanges = new Set(
    ((billedChangeRes.data || []) as Pick<PaymentLineRow, "scope_change_id">[])
      .map((line) => line.scope_change_id)
      .filter(Boolean),
  );

  const postedIds = ((slipsRes.data || []) as { id: string }[]).map((row) => row.id);
  const postedActs = postedIds.length
    ? await gate.supabase.from("acceptance_acts").select("measurement_id, result").in("measurement_id", postedIds)
    : { data: [], error: null };
  if (postedActs.error) return jsonError(postedActs.error.message, 400);
  const actOfPost = new Map(((postedActs.data || []) as { measurement_id: string; result: string }[]).map((row) => [row.measurement_id, row.result]));

  const slipLines = ((slipsRes.data || []) as Pick<
    MeasurementRecord,
    "id" | "slip_code" | "description" | "quantity" | "rate" | "entry_kind" | "certified" | "project_id"
  >[])
    .filter((slip) => slip.project_id === found.project!.id)
    .filter((slip) =>
      canBillWithAct({
        entryKind: slip.entry_kind === "nghiem_thu" ? "nghiem_thu" : "thuc_hien",
        certified: slip.certified,
        alreadyBilled: billedMeasurements.has(slip.id),
        actResult: actOfPost.get(slip.id) || null,
      }),
    )
    .map((slip) => {
      const qty = Number(slip.quantity);
      const rate = Number(slip.rate || 0);
      return {
        measurement_id: slip.id,
        scope_change_id: null,
        source: "nghiem_thu" as const,
        description: slip.description || slip.slip_code,
        qty,
        rate,
        amount: Math.round(qty * rate),
      };
    });

  const changeLines = ((changesRes.data || []) as (Pick<ScopeChangeRow, "id" | "code" | "title" | "amount" | "status"> & {
    project_id: string;
  })[])
    .filter((row) => row.project_id === found.project!.id)
    .filter((row) => canBillChange(row.status, billedChanges.has(row.id)))
    .map((row) => {
      const amount = Math.round(Number(row.amount));
      return {
        measurement_id: null,
        scope_change_id: row.id,
        source: "phat_sinh" as const,
        description: `${row.code} ${row.title}`.trim(),
        qty: 1,
        rate: amount,
        amount,
      };
    });

  const chosen = [...slipLines, ...changeLines];
  if (!chosen.length) return jsonError("Chưa có khối lượng đã nghiệm thu để thanh toán.", 400);

  const workOrderId = String(body?.workOrderId || "");
  let party: "chu_dau_tu" | "thau_phu" = "chu_dau_tu";
  let percent = Number(body?.retentionPercent ?? 0);
  if (workOrderId) {
    const order = await gate.supabase
      .from("work_orders")
      .select("id, retention_percent, project_id")
      .eq("id", workOrderId)
      .maybeSingle();
    if (order.error) return jsonError(order.error.message, 400);
    const row = order.data as { id: string; retention_percent: number | null; project_id: string } | null;
    if (!row || row.project_id !== found.project.id) return jsonError("Hợp đồng thầu phụ không thuộc công trình này.", 400);
    party = "thau_phu";
    percent = row.retention_percent == null ? Number.NaN : Number(row.retention_percent);
  }

  let totals: ReturnType<typeof certificateTotals>;
  let kept = percent;
  let net = 0;
  const advanceRecovery = Math.round(Number(body?.advanceRecovery ?? 0));
  try {
    kept = retentionPercentFor(party, party === "thau_phu" ? percent : null, percent);
    totals = certificateTotals(chosen.map((line) => line.amount), kept);
    const [given, taken] = await Promise.all([
      gate.supabase.from("contract_advances").select("amount").eq("project_id", found.project.id),
      gate.supabase.from("payment_certificates").select("advance_recovery, status").eq("project_id", found.project.id),
    ]);
    if (given.error) return jsonError(given.error.message, 400);
    if (taken.error) return jsonError(taken.error.message, 400);
    const left = remainingAdvance(
      ((given.data || []) as { amount: number }[]).reduce((sum, row) => sum + Number(row.amount), 0),
      ((taken.data || []) as { advance_recovery: number; status: string }[])
        .filter((row) => row.status !== "cancelled")
        .reduce((sum, row) => sum + Number(row.advance_recovery || 0), 0),
    );
    if (advanceRecovery > left) return jsonError("Thu hồi tạm ứng vượt số còn lại.", 400);
    net = paymentSettlement({ gross: totals.gross, retentionAmount: totals.retentionAmount, advanceRecovery });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Tỷ lệ giữ lại từ 0 đến 100.", 400);
  }

  const created = await gate.supabase
    .from("payment_certificates")
    .insert({
      project_id: found.project.id,
      period_from: periodFrom,
      period_to: periodTo,
      party,
      work_order_id: workOrderId || null,
      retention_percent: kept,
      gross: totals.gross,
      retention_amount: totals.retentionAmount,
      advance_recovery: advanceRecovery,
      net,
    })
    .select("id, code")
    .single();
  if (created.error) return jsonError(created.error.message, 400);

  const certificate = created.data as Pick<PaymentCertificateRow, "id" | "code">;
  const lined = await gate.supabase.from("payment_lines").insert(
    chosen.map((line) => ({ ...line, certificate_id: certificate.id })),
  );
  if (lined.error) return jsonError(lined.error.message, 400);
  return NextResponse.json({ id: certificate.id, code: certificate.code, ...totals, advanceRecovery, net });
}
