import { NextResponse } from "next/server";
import { listedForDayWork, openProjectPlan, projectPhase, todayInHoChiMinh, isCalendarDay } from "@/lib/construction/rules";
import { addToLedger, emptyLedger, jsonError, loadSettings, requireUser } from "@/lib/data/field";
import { assignedIds, requireDuty } from "@/lib/data/people";
import { callSurvey } from "@/lib/data/surveys";
import type { BoqRecord, Json, MeasurementRecord, ProjectRecord } from "@/lib/supabase/database.types";
import type { ProjectRow } from "@/lib/domain/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;

  const { supabase } = gate;
  const url = new URL(request.url);
  const all = url.searchParams.get("all") === "1";
  const lite = url.searchParams.get("lite") === "1";
  const started = url.searchParams.get("started") === "1";

  const basic = "id, code, name, status, company, customer, expected_start_date, expected_end_date";
  const rich = `${basic}, customer_id, gate, validated_on`;
  let richQuery = supabase.from("projects").select(rich).order("name");
  if (!all) richQuery = richQuery.in("status", ["Open", "Preparing"]);
  let basicQuery = supabase.from("projects").select(basic).order("name");
  if (!all) basicQuery = basicQuery.in("status", ["Open", "Preparing"]);
  const [richRes, scope] = await Promise.all([
    richQuery,
    assignedIds(supabase, gate.user.id).then(
      (ids) => ({ ids, error: null as string | null }),
      (err: unknown) => ({ ids: null as Set<string> | null, error: err instanceof Error ? err.message : "Không kiểm được công trình được phân công." }),
    ),
  ]);
  const projectRes = richRes.error && /column|schema cache/i.test(richRes.error.message) ? await basicQuery : richRes;
  if (projectRes.error) return jsonError(projectRes.error.message, 400);
  if (scope.error) return jsonError(scope.error, 400);

  let rows = (projectRes.data || []) as (Pick<
    ProjectRecord,
    "id" | "code" | "name" | "status" | "company" | "customer" | "expected_start_date" | "expected_end_date"
  > & { customer_id?: string | null; gate?: string | null })[];
  if (scope.ids) rows = rows.filter((row) => scope.ids!.has(row.id));
  if (started) rows = rows.filter((row) => listedForDayWork(row.status, row.gate));

  // Picker / archive: names only — no BOQ or measurement scan.
  if (lite) {
    const payload: ProjectRow[] = rows.map((project) => ({
      name: project.code,
      project_name: project.name,
      status: project.status,
      percent_complete: 0,
      boq_progress_percent: 0,
      percent_complete_display: 0,
      progress_source: "BOQ Qty",
      expected_start_date: project.expected_start_date,
      expected_end_date: project.expected_end_date,
      company: project.company,
      customer: project.customer,
      customer_id: project.customer_id,
      gate: project.gate,
      ...phaseOf(project),
    }));
    return NextResponse.json({ projects: payload, count: payload.length, lite: true });
  }

  const settings = await loadSettings(supabase).catch(() => null);
  const ids = rows.map((row) => row.id);
  const source = settings?.dashboard_progress_source || "BOQ Qty";

  const plannedQty = new Map<string, number>();
  const plannedAmt = new Map<string, number>();
  const doneQty = new Map<string, number>();
  const doneAmt = new Map<string, number>();

  if (ids.length) {
    const [boqRes, slipRes] = await Promise.all([
      supabase.from("boq_items").select("id, project_id, planned_qty, rate").in("project_id", ids),
      supabase
        .from("measurements")
        .select("project_id, boq_item_id, quantity, rate, entry_kind, approval_status")
        .in("project_id", ids)
        .in("approval_status", ["Approved", "Pending Approval"]),
    ]);
    if (boqRes.error) return jsonError(boqRes.error.message, 400);
    if (slipRes.error) return jsonError(slipRes.error.message, 400);

    const items = (boqRes.data || []) as Pick<BoqRecord, "id" | "project_id" | "planned_qty" | "rate">[];
    const slips = (slipRes.data || []) as Pick<
      MeasurementRecord,
      "project_id" | "boq_item_id" | "quantity" | "rate" | "entry_kind" | "approval_status"
    >[];

    const rateByBoq = new Map<string, number>();
    for (const item of items) {
      const pid = item.project_id;
      const qty = Number(item.planned_qty || 0);
      const rate = Number(item.rate || 0);
      plannedQty.set(pid, (plannedQty.get(pid) || 0) + qty);
      plannedAmt.set(pid, (plannedAmt.get(pid) || 0) + qty * rate);
      rateByBoq.set(item.id, rate);
    }

    // O(slips) — not O(boq × slips).
    for (const slip of slips) {
      const ledger = emptyLedger();
      addToLedger(ledger, slip);
      if (!ledger.executed) continue;
      const pid = slip.project_id;
      const rate = slip.boq_item_id ? rateByBoq.get(slip.boq_item_id) ?? Number(slip.rate || 0) : Number(slip.rate || 0);
      doneQty.set(pid, (doneQty.get(pid) || 0) + ledger.executed);
      doneAmt.set(pid, (doneAmt.get(pid) || 0) + ledger.executed * rate);
    }
  }

  const payload: ProjectRow[] = rows.map((project) => {
    const plannedQ = plannedQty.get(project.id) || 0;
    const plannedA = plannedAmt.get(project.id) || 0;
    const doneQ = doneQty.get(project.id) || 0;
    const doneA = doneAmt.get(project.id) || 0;
    const percent =
      source === "BOQ Amount"
        ? plannedA > 0
          ? (doneA / plannedA) * 100
          : 0
        : plannedQ > 0
          ? (doneQ / plannedQ) * 100
          : 0;

    return {
      name: project.code,
      project_name: project.name,
      status: project.status,
      percent_complete: percent,
      boq_progress_percent: percent,
      percent_complete_display: percent,
      progress_source: source,
      expected_start_date: project.expected_start_date,
      expected_end_date: project.expected_end_date,
      company: project.company,
      customer: project.customer,
      customer_id: project.customer_id,
      gate: project.gate,
      ...phaseOf(project),
    };
  });

  return NextResponse.json({ projects: payload, count: payload.length });
}

function text(value: unknown) {
  const trimmed = String(value || "").trim();
  return trimmed || null;
}

function phaseOf(project: { status?: string | null; gate?: string | null; expected_start_date?: string | null }) {
  const phase = projectPhase({
    status: project.status,
    gate: project.gate,
    expectedStart: project.expected_start_date,
    today: todayInHoChiMinh(),
  });
  return { phase_code: phase.code, phase_label: phase.label };
}

type HeadInput = { title?: unknown; detail?: unknown; requirement?: unknown; proposal?: unknown; caution?: unknown; photos?: unknown };

export async function POST(request: Request) {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const code = String(body?.code || "").trim();
  const name = String(body?.name || "").trim();
  if (!code || !name) return jsonError("Nhập mã và tên công trình.", 400);

  const mode = body?.mode === "thuc_dia" ? "thuc_dia" : body?.mode === "truc_tiep" ? "truc_tiep" : "";
  const start = text(body?.expected_start_date);
  const end = text(body?.expected_end_date);
  if (start && !isCalendarDay(start)) return jsonError("Ngày bắt đầu không hợp lệ.", 400);
  if (end && !isCalendarDay(end)) return jsonError("Ngày kết thúc không hợp lệ.", 400);
  if (start && end && end < start) return jsonError("Ngày kết thúc không trước ngày bắt đầu.", 400);
  const engineerId = text(body?.engineer_id);
  const managerIds = uniqueIds([text(body?.manager_id), ...idList(body?.manager_ids)]);
  const workerIds = idList(body?.worker_ids);
  if (mode === "thuc_dia" && !engineerId) return jsonError("Chọn kỹ sư đi thực địa.", 400);
  if (mode === "truc_tiep" && !managerIds.length) return jsonError("Chọn kỹ sư quản lý có trong danh sách.", 400);

  let customerId = text(body?.customer_id);
  let customerName = text(body?.customer);
  const newCustomer = String(body?.new_customer_name || "").trim();
  if (newCustomer) {
    const created = await gate.supabase.from("customers").insert({
      name: newCustomer,
      phone: text(body?.new_customer_phone),
      address: text(body?.new_customer_address),
    }).select("id, name").single();
    if (created.error) {
      return jsonError(/customers|schema cache|does not exist/i.test(created.error.message) ? "Chưa chạy file SQL kho dữ liệu trên Supabase." : created.error.message, 400);
    }
    const savedCustomer = created.data as { id: string; name: string };
    customerId = savedCustomer.id;
    customerName = savedCustomer.name;
  }

  const plan = openProjectPlan(mode);
  const row = {
    code,
    name,
    status: plan.status,
    company: text(body?.company),
    customer: customerName,
    customer_id: customerId,
    lead_id: text(body?.lead_id),
    gate: plan.gate,
    validated_on: null,
    expected_start_date: start,
    expected_end_date: end,
    site_address: text(body?.site_address) || "",
    requirement: String(body?.requirement || ""),
    proposal: String(body?.proposal || ""),
    caution: String(body?.caution || ""),
  };
  let inserted = await gate.supabase.from("projects").insert(row).select("id, code").single();
  if (inserted.error && /column|schema cache/i.test(inserted.error.message)) {
    if (mode || customerId || body?.requirement || body?.proposal || body?.caution) {
      return jsonError("Chưa chạy file SQL kho dữ liệu trên Supabase.", 400);
    }
    inserted = await gate.supabase.from("projects").insert({
      code,
      name,
      status: "Open",
      company: text(body?.company),
      customer: customerName,
      expected_start_date: start,
      expected_end_date: end,
    }).select("id, code").single();
  }
  if (inserted.error || !inserted.data) {
    const message = inserted.error?.message.includes("duplicate")
      ? "Mã công trình đã tồn tại."
      : inserted.error?.message || "Không tạo được công trình.";
    return jsonError(message, 400);
  }
  const saved = inserted.data as { id: string; code: string };
  await gate.supabase.from("project_members").insert({
    project_id: saved.id,
    user_id: gate.user.id,
    member_role: "admin",
  });
  const watchId = text(body?.lead_id);
  const members = [
    ...managerIds.map((id) => ({ id, role: "admin" as const })),
    plan.addFieldEngineerAsMember && engineerId ? { id: engineerId, role: "engineer" as const } : null,
    watchId ? { id: watchId, role: "engineer" as const } : null,
  ].filter((item): item is { id: string; role: "engineer" | "admin" } => Boolean(item));
  const seen = new Set<string>([gate.user.id]);
  for (const member of members) {
    if (seen.has(member.id)) continue;
    seen.add(member.id);
    await gate.supabase.from("project_members").insert({
      project_id: saved.id,
      user_id: member.id,
      member_role: member.role,
    });
  }
  const staffWarning = await assignProjectStaff(gate.supabase, saved.id, managerIds, workerIds);

  const heads = Array.isArray(body?.heads) ? (body.heads as HeadInput[]) : [];
  const headRows = heads
    .map((head, index) => ({
      project_id: saved.id,
      sort_no: index,
      title: String(head.title || "").trim(),
      detail: String(head.detail || "").trim(),
      requirement: String(head.requirement || "").trim(),
      proposal: String(head.proposal || "").trim(),
      caution: String(head.caution || "").trim(),
      photos: Array.isArray(head.photos) ? head.photos.map((url) => String(url || "").trim()).filter(Boolean) : [],
    }))
    .filter((head) => head.title);
  if (headRows.length) {
    const headInsert = await gate.supabase.from("project_heads").insert(headRows.map(({ photos: _photos, ...row }) => row)).select("id");
    if (headInsert.error && !/schema cache|does not exist/i.test(headInsert.error.message)) {
      return jsonError(headInsert.error.message, 400);
    }
    await gate.supabase.from("tasks").insert(headRows.map((head, index) => ({
      project_id: saved.id,
      code: `HM-${String(index + 1).padStart(2, "0")}`,
      subject: head.title,
      status: "Open",
    })));
    const photoRows = headRows.flatMap((head) => head.photos.map((url) => ({
      project_id: saved.id,
      kind: "hien_trang",
      title: head.title,
      file_url: url,
      storage_key: url,
      note: "Ảnh hạng mục khi tạo chi tiết dự án",
      taken_on: todayInHoChiMinh(),
      created_by: gate.user.id,
    })));
    if (photoRows.length) {
      const savedPhotos = await gate.supabase.from("documents").insert(photoRows);
      if (savedPhotos.error) {
        const plain = photoRows.map(({ created_by: _by, ...rest }) => rest);
        const again = await gate.supabase.from("documents").insert(plain);
        if (again.error) {
          return NextResponse.json({ code: saved.code, warning: joinWarning(staffWarning, "Công trình đã tạo nhưng chưa lưu được ảnh hạng mục.") });
        }
      }
    }
  }

  let survey: { id?: string; code?: string } | null = null;
  if (mode === "thuc_dia") {
    try {
      const opened = await callSurvey(gate.supabase, "open_survey", {
        title: name,
        client_name: customerName || "Khách hàng",
        address: text(body?.site_address) || "",
        assignees: [engineerId],
      } as Json);
      const pack = opened as { id?: string; code?: string };
      survey = pack;
      if (pack.id) {
        const linked = await gate.supabase.rpc("attach_survey_project", { p_survey: pack.id, p_project: saved.id });
        if (linked.error && !/schema cache|does not exist/i.test(linked.error.message)) {
          return NextResponse.json({ code: saved.code, survey, warning: linked.error.message });
        }
      }
    } catch (err) {
      return NextResponse.json({
        code: saved.code,
        warning: err instanceof Error ? err.message : "Dự án đã mở nhưng chưa gửi được gói thực địa.",
      });
    }
  }

  return NextResponse.json({ code: saved.code, survey, warning: staffWarning || undefined });
}

function idList(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item || "").trim()).filter(Boolean) : [];
}

function uniqueIds(values: (string | null)[]) {
  return [...new Set(values.filter((item): item is string => Boolean(item)))];
}

function joinWarning(first: string, second: string) {
  return [first, second].filter(Boolean).join(" ");
}

async function assignProjectStaff(
  supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>,
  projectId: string,
  managerIds: string[],
  workerIds: string[],
) {
  const rows = new Map<string, "nhan_cong" | "ky_su">();
  for (const workerId of workerIds) rows.set(workerId, "nhan_cong");
  for (const profileId of managerIds) {
    const workerId = await workerForProfile(supabase, profileId);
    if (workerId) rows.set(workerId, "ky_su");
  }
  if (!rows.size) return "";
  const saved = await supabase.from("project_staff").insert([...rows.entries()].map(([worker_id, role]) => ({
    project_id: projectId,
    worker_id,
    role,
  })));
  if (saved.error && /project_staff|schema cache|does not exist/i.test(saved.error.message)) {
    return "Công trình đã tạo. Chưa chạy file SQL gán người, nên danh sách chấm công chưa lưu.";
  }
  if (saved.error) return saved.error.message;
  return "";
}

async function workerForProfile(
  supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>,
  profileId: string,
) {
  const found = await supabase.from("workers").select("id").eq("profile_id", profileId).limit(1);
  const existing = (found.data || []) as { id: string }[];
  if (!found.error && existing[0]) return existing[0].id;
  const profile = await supabase.from("profiles").select("full_name, email").eq("id", profileId).maybeSingle();
  const person = profile.data as { full_name?: string | null; email?: string | null } | null;
  const fullName = person?.full_name || person?.email || "Kỹ sư quản lý";
  let inserted = await supabase.from("workers").insert({
    full_name: fullName,
    role_title: "Kỹ sư quản lý",
    kind: "ky_su",
    profile_id: profileId,
  }).select("id").single();
  if (inserted.error && /kind|schema cache|column/i.test(inserted.error.message)) {
    inserted = await supabase.from("workers").insert({
      full_name: fullName,
      role_title: "Kỹ sư quản lý",
      profile_id: profileId,
    }).select("id").single();
  }
  if (inserted.error || !inserted.data) return null;
  return (inserted.data as { id: string }).id;
}
