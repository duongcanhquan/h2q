import { NextResponse } from "next/server";
import { jsonError, loadSettings, requireUser } from "@/lib/data/field";
import { requireDuty } from "@/lib/data/people";
import { acceptanceFields, shouldWriteAcceptanceAct, withinAcceptanceWindow } from "@/lib/construction/rules";
import { notifyTelegram } from "@/lib/notify/telegram";
import type { Json, MeasurementRecord } from "@/lib/supabase/database.types";
import type { MeasurementApprovalResult } from "@/lib/domain/types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const gate = await requireDuty("kiem_soat");
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase } = gate;
  const { id } = await params;
  const slipCode = decodeURIComponent(id);

  let action = "";
  let reason = "";
  let place = "";
  let nextWorkAllowed = false;
  let repairRequest = "";
  try {
    const body = (await request.json()) as { action?: string; reason?: string; place?: string; nextWorkAllowed?: boolean; repairRequest?: string };
    action = body.action === "reject" ? "reject" : body.action === "approve" ? "approve" : "";
    reason = body.reason?.trim() || "";
    place = body.place?.trim() || "";
    nextWorkAllowed = body.nextWorkAllowed === true;
    repairRequest = body.repairRequest?.trim() || "";
  } catch {
    return jsonError("Dữ liệu duyệt không đọc được.", 400);
  }
  if (!action) return jsonError("Thiếu thao tác duyệt hoặc từ chối.", 400);

  const found = await supabase
    .from("measurements")
    .select("id, slip_code, image_urls, entry_kind, approval_level")
    .eq("slip_code", slipCode)
    .maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  if (!found.data) return jsonError("Không tìm thấy phiếu.", 404);
  const slip = found.data as Pick<MeasurementRecord, "id" | "slip_code" | "image_urls" | "entry_kind" | "approval_level">;
  const settings = await loadSettings(supabase);
  const levels = settings.approval_chain_length || 1;
  const finalStep = (slip.approval_level || 0) + 1 >= levels;
  const closingAcceptance = slip.entry_kind === "nghiem_thu" && finalStep;
  let acceptanceChoice: ReturnType<typeof acceptanceFields> | null = null;
  if (closingAcceptance) {
    try {
      acceptanceChoice = acceptanceFields({
        accepted: action === "approve",
        nextWorkAllowed,
        repairRequest: action === "reject" ? reason : repairRequest,
        place,
      });
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Biên bản chưa đủ.", 400);
    }
  }

  if (action === "approve") {
    const photos = slip.image_urls?.length || 0;
    if (settings.min_photos_on_approve > 0 && photos < settings.min_photos_on_approve) {
      return jsonError(`Cần tối thiểu ${settings.min_photos_on_approve} ảnh trước khi duyệt.`, 400);
    }
  }

  const decided = await supabase.rpc("decide_measurement", {
    p_id: slip.id,
    p_action: action,
    p_reason: reason || null,
  });
  if (decided.error) return jsonError(decided.error.message, 400);

  const result = (decided.data || {}) as Json;
  const payload = (typeof result === "object" && result && !Array.isArray(result) ? result : {}) as Record<
    string,
    Json | undefined
  >;
  const body: MeasurementApprovalResult = {
    measurement_book: String(payload.measurement_book || slip.slip_code),
    approval_status: payload.approval_status ? String(payload.approval_status) : undefined,
    approval_level: numberOrUndefined(payload.approval_level),
    approval_levels: numberOrUndefined(payload.approval_levels),
    awaiting_next_level: numberOrUndefined(payload.awaiting_next_level),
    certified: numberOrUndefined(payload.certified),
    entry_kind: payload.entry_kind ? String(payload.entry_kind) : slip.entry_kind,
    ledger: payload.ledger ? String(payload.ledger) : undefined,
    measured_total: numberOrUndefined(payload.measured_total),
  };

  const acceptance = await recordAcceptanceAct(supabase, slip.id, {
    entryKind: body.entry_kind || slip.entry_kind,
    certified: body.certified === 1,
    approvalStatus: body.approval_status || "",
    awaitingNextLevel: body.awaiting_next_level === 1,
  }, acceptanceChoice);
  if (acceptance.act) body.acceptance = acceptance.act;
  if (acceptance.error) body.acceptance_error = acceptance.error;

  if (settings.telegram_enabled) {
    const verb =
      body.awaiting_next_level
        ? "chuyển cấp"
        : action === "reject"
          ? "từ chối"
          : body.certified
            ? "chứng nhận"
            : "duyệt sản lượng";
    void notifyTelegram(`Phiếu ${body.measurement_book} đã ${verb}.`);
  }

  return NextResponse.json(body);
}

async function recordAcceptanceAct(
  supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>,
  measurementId: string,
  decision: { entryKind: string; certified: boolean; approvalStatus: string; awaitingNextLevel: boolean },
  choice: ReturnType<typeof acceptanceFields> | null,
): Promise<{ act?: MeasurementApprovalResult["acceptance"]; error?: string }> {
  if (!shouldWriteAcceptanceAct(decision)) return {};
  const prior = await supabase.from("acceptance_acts").select("id").eq("measurement_id", measurementId).maybeSingle();
  if (prior.error) return { error: prior.error.message };
  if (prior.data) return {};

  const fresh = await supabase
    .from("measurements")
    .select("project_id, created_at, approved_at, created_by, approved_by, reject_reason")
    .eq("id", measurementId)
    .maybeSingle();
  if (fresh.error) return { error: fresh.error.message };
  if (!fresh.data) return { error: "Không tìm thấy phiếu để lập biên bản." };
  const slip = fresh.data as Pick<
    MeasurementRecord,
    "project_id" | "created_at" | "approved_at" | "created_by" | "approved_by" | "reject_reason"
  >;

  const [projectRes, peopleRes] = await Promise.all([
    supabase.from("projects").select("name").eq("id", slip.project_id).maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", [slip.created_by, slip.approved_by].filter((id): id is string => Boolean(id))),
  ]);
  if (projectRes.error) return { error: projectRes.error.message };
  if (peopleRes.error) return { error: peopleRes.error.message };

  const people = new Map(
    ((peopleRes.data || []) as { id: string; full_name: string | null; email: string | null }[]).map((row) => [row.id, row]),
  );
  const label = (id: string | null) => {
    const person = id ? people.get(id) : undefined;
    return person?.full_name?.trim() || person?.email?.trim() || "";
  };
  const accepted = decision.certified;
  const decidedAt = slip.approved_at || new Date().toISOString();
  const fields = choice || acceptanceFields({
    accepted,
    nextWorkAllowed: accepted,
    repairRequest: accepted ? "" : slip.reject_reason || "Không chấp nhận nghiệm thu",
    place: (projectRes.data as { name?: string } | null)?.name || "Hiện trường",
  });
  const act = {
    conclusion: fields.conclusion,
    within24h: slip.approved_at ? withinAcceptanceWindow(new Date(slip.created_at), new Date(slip.approved_at)) : false,
    signerContractor: label(slip.created_by),
    signerSupervisor: label(slip.approved_by),
    result: fields.result,
    nextWorkAllowed: fields.nextWorkAllowed,
    place: fields.place,
  };
  const inserted = await supabase.from("acceptance_acts").insert({
    measurement_id: measurementId,
    project_id: slip.project_id,
    requested_at: slip.created_at,
    decided_at: decidedAt,
    result: act.result,
    conclusion: act.conclusion,
    repair_request: fields.repairRequest,
    next_work_allowed: fields.nextWorkAllowed,
    signer_contractor: act.signerContractor,
    signer_supervisor: act.signerSupervisor,
    signer_subcontractor: null,
    place_text: fields.place,
    within_24h: act.within24h,
  });
  if (inserted.error) {
    if (inserted.error.code === "23505") return {};
    return { error: inserted.error.message };
  }
  return { act };
}

function numberOrUndefined(value: Json | undefined) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value !== "" && Number.isFinite(Number(value))) return Number(value);
  return undefined;
}
