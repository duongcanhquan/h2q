import { NextResponse } from "next/server";
import {
  addToLedger,
  emptyLedger,
  entryKindOf,
  geofenceRing,
  jsonError,
  loadSettings,
  num,
  type Db,
} from "@/lib/data/field";
import { assignedIds, requireDuty } from "@/lib/data/people";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import { notifyTelegram } from "@/lib/notify/telegram";
import { cleanRemarks, previewQuantitySlip } from "@/lib/quantity/slip";
import { evaluateGeofence } from "@/lib/geo/geofence";
import type { BoqRecord, MeasurementRecord, ProjectRecord, TaskRecord } from "@/lib/supabase/database.types";
import type { SubmitMeasurementPayload } from "@/lib/domain/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const gate = await requireDuty("thi_cong");
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase, user } = gate;

  let raw: SubmitMeasurementPayload & { items?: SubmitMeasurementPayload[] };
  try {
    raw = (await request.json()) as SubmitMeasurementPayload & { items?: SubmitMeasurementPayload[] };
  } catch {
    return jsonError("Dữ liệu phiếu không đọc được.", 400);
  }
  const items = Array.isArray(raw.items) ? raw.items : [raw];
  if (!items.length || !items[0]?.project) return jsonError("Thiếu công trình hoặc hạng mục.", 400);

  const [settings, projectRes] = await Promise.all([
    loadSettings(supabase),
    supabase.from("projects").select("id, code, name, geofence").eq("code", items[0].project).maybeSingle(),
  ]);
  if (!settings.enable_measurement_book) return jsonError("Sổ khối lượng đang tắt.", 400);
  if (projectRes.error) return jsonError(projectRes.error.message, 400);
  if (!projectRes.data) return jsonError("Không tìm thấy công trình.", 404);
  const project = projectRes.data as ProjectRecord;
  const scope = await assignedIds(supabase, user.id);
  if (scope && !scope.has(project.id)) return jsonError("Bạn không được gửi phiếu công trình này.", 403);
  const hidden = await denyHiddenSiteWork(supabase, user.id, project.id);
  if (hidden) return hidden;

  const results = await Promise.all(items.map((item) => item.project === project.code
    ? writeMeasurement(supabase, user.id, settings, project, item)
    : Promise.resolve({ error: "Phiếu không cùng công trình.", status: 400, body: null })));
  if (!Array.isArray(raw.items)) {
    const first = results[0];
    if (first.error) return jsonError(first.error, first.status || 400);
    return NextResponse.json(first.body);
  }
  const errors = results.flatMap((row) => row.error ? [row.error] : []);
  if (errors.length === results.length) return jsonError(errors.join(" "), 400);
  return NextResponse.json({ ok: errors.length === 0, count: results.length - errors.length, errors });
}

async function writeMeasurement(
  supabase: Db,
  userId: string,
  settings: Awaited<ReturnType<typeof loadSettings>>,
  project: ProjectRecord,
  body: SubmitMeasurementPayload,
): Promise<{ error: string; status: number; body: Record<string, unknown> | null }> {
  const clientRequestId = body.client_request_id?.trim() || null;
  if (clientRequestId) {
    const existing = await supabase
      .from("measurements")
      .select("id, slip_code, approval_status")
      .eq("client_request_id", clientRequestId)
      .maybeSingle();
    if (existing.data) {
      const row = existing.data as Pick<MeasurementRecord, "slip_code" | "approval_status">;
      return { error: "", status: 200, body: {
        measurement_book: row.slip_code,
        approval_status: row.approval_status,
        duplicate: true,
      } };
    }
  }

  const qty = num(body.quantity);
  if (qty == null || qty === 0) return { error: "Nhập khối lượng khác 0.", status: 400, body: null };
  if (!body.task) return { error: "Thiếu công trình hoặc hạng mục.", status: 400, body: null };

  const imageUrls = (body.image_urls || []).map((url) => url.trim()).filter(Boolean);
  if (settings.min_photos_on_submit > 0 && imageUrls.length < settings.min_photos_on_submit) {
    return { error: `Cần tối thiểu ${settings.min_photos_on_submit} ảnh.`, status: 400, body: null };
  }
  if (settings.gps_required && (num(body.gps_lat) == null || num(body.gps_lng) == null)) {
    return { error: "GPS bắt buộc.", status: 400, body: null };
  }

  const [taskRes, boqRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, code, subject")
      .eq("id", body.task)
      .eq("project_id", project.id)
      .maybeSingle(),
    body.boq_item
      ? supabase
          .from("boq_items")
          .select("id, planned_qty, rate, unit")
          .eq("id", body.boq_item)
          .eq("project_id", project.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (taskRes.error) return { error: taskRes.error.message, status: 400, body: null };
  if (!taskRes.data) return { error: "Hạng mục không thuộc công trình này.", status: 400, body: null };
  const task = taskRes.data as TaskRecord;
  if (boqRes.error) return { error: boqRes.error.message, status: 400, body: null };
  const boq = (boqRes.data as BoqRecord | null) ?? null;
  if (body.boq_item && !boq) return { error: "Đầu việc không thuộc công trình này.", status: 400, body: null };

  const kind = entryKindOf(body.entry_kind);
  const remarks = cleanRemarks(body.remarks);
  let overLimit = false;
  if (boq) {
    const slipRes = await supabase
      .from("measurements")
      .select("quantity, entry_kind, approval_status")
      .eq("boq_item_id", boq.id)
      .in("approval_status", ["Approved", "Pending Approval"]);
    if (slipRes.error) return { error: slipRes.error.message, status: 400, body: null };
    const ledger = emptyLedger();
    for (const slip of slipRes.data || []) addToLedger(ledger, slip);
    const preview = previewQuantitySlip({
      kind,
      qty,
      contract: Number(boq.planned_qty) || 0,
      executed: ledger.executed,
      accepted: ledger.accepted,
      pendingExecuted: ledger.executed_pending,
      pendingAccepted: ledger.accepted_pending,
      policy: settings.boq_over_limit_policy,
      hasNote: Boolean(remarks),
    });
    if (preview.action === "block") return { error: preview.message, status: 400, body: null };
    overLimit = preview.over;
  }

  const fence = evaluateGeofence(
    settings.geofence_enforcement,
    num(body.gps_lat),
    num(body.gps_lng),
    geofenceRing(project.geofence),
  );
  if (fence.action === "block") return { error: `${fence.message} Không gửi được.`, status: 400, body: null };

  const approval = settings.auto_request_approval_default ? "Pending Approval" : "Draft";
  const rate = num(body.rate) ?? (boq ? Number(boq.rate) || null : null);
  const billed = num(body.billed_amount) ?? (rate != null ? rate * qty : null);

  const { data: inserted, error: insertError } = await supabase
    .from("measurements")
    .insert({
      project_id: project.id,
      task_id: task.id,
      boq_item_id: boq?.id ?? null,
      created_by: userId,
      measurement_date: body.date || new Date().toISOString().slice(0, 10),
      quantity: qty,
      entry_kind: kind,
      description: body.description || task.subject,
      remarks: remarks || null,
      uom: body.uom || boq?.unit || null,
      rate,
      billed_amount: billed,
      work_order: body.work_order?.trim() || null,
      image_urls: imageUrls,
      gps_lat: num(body.gps_lat),
      gps_lng: num(body.gps_lng),
      gps_accuracy: num(body.gps_accuracy),
      geofence_outside: fence.outside === 1,
      over_limit: overLimit,
      approval_status: approval,
      client_request_id: clientRequestId,
    })
    .select("slip_code, approval_status, quantity")
    .single();

  if (insertError) return { error: insertError.message, status: 400, body: null };
  const saved = inserted as Pick<MeasurementRecord, "slip_code" | "approval_status" | "quantity">;

  if (settings.telegram_enabled) {
    const label = kind === "nghiem_thu" ? "Nghiệm thu" : "Thực hiện";
    void notifyTelegram(
      `${label} ${saved.slip_code} · ${project.name} · KL ${saved.quantity} · ${saved.approval_status}`,
    );
  }

  return { error: "", status: 200, body: {
    measurement_book: saved.slip_code,
    approval_status: saved.approval_status,
    project: project.code,
    task: task.id,
    measured_total: saved.quantity,
    boq_over_limit_warn: overLimit ? 1 : 0,
  } };
}
