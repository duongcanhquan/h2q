import { NextResponse } from "next/server";
import { shiftsOverlap, todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import { noteRequired, shiftCredit, workerBoardStamp } from "@/lib/construction/staff-clock";
import { jsonError, requireUser, type Db } from "@/lib/data/field";
import { loadAccess, requireAnyDuty } from "@/lib/data/people";
import { loadShiftMarks } from "@/lib/data/pay";
import { projectByCode } from "@/lib/data/registers";

export const runtime = "nodejs";

type Row = {
  id: string;
  project_id: string;
  worker_id: string;
  work_date: string;
  status: string;
  start_time: string | null;
  end_time: string | null;
  note: string | null;
  checked_by: string | null;
  checked_at: string | null;
  source?: string | null;
  shift_kind?: string | null;
  admin_edit?: boolean | null;
};

function hours(minutes: number) {
  return Math.round((minutes / 60) * 10) / 10;
}

function markOf(row: Row) {
  if (row.status === "Vắng" || !row.start_time || !row.end_time) {
    return { workedHours: 0, overtimeHours: 0, late: false, onTime: false };
  }
  try {
    const shift = workShift(row.start_time.slice(0, 5), row.end_time.slice(0, 5));
    return {
      workedHours: hours(shift.workedMinutes),
      overtimeHours: hours(shift.overtimeMinutes),
      late: shift.late,
      onTime: !shift.late && shift.overtimeMinutes === 0,
    };
  } catch {
    return { workedHours: 0, overtimeHours: 0, late: false, onTime: false };
  }
}

async function memberOrAdmin(supabase: Db, userId: string, role: string, projectId: string) {
  if (role === "superadmin") return true;
  const member = await supabase.from("project_members").select("project_id").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
  if (member.error) throw new Error(member.error.message);
  return Boolean(member.data);
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["thi_cong", "kiem_soat", "quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const code = url.searchParams.get("project") || "";
  const month = url.searchParams.get("month") || todayInHoChiMinh().slice(0, 7);
  try {
    const project = code ? await projectByCode(gate.supabase, code, gate.user.id) : null;
    if (code && !project) return jsonError("Không tìm thấy công trình.", 404);
    let query = gate.supabase.from("attendance").select("id, project_id, worker_id, work_date, status, start_time, end_time, note, checked_by, checked_at, source, shift_kind, admin_edit").order("work_date", { ascending: false }).limit(400);
    if (project) query = query.eq("project_id", project.id);
    if (/^\d{4}-\d{2}$/.test(month)) {
      query = query.gte("work_date", `${month}-01`).lt("work_date", monthEnd(month));
    }
    const [rows, jobs, staff, member] = await Promise.all([
      query,
      project ? gate.supabase.from("crew_jobs").select("crew_id").eq("project_id", project.id) : Promise.resolve({ data: [], error: null }),
      project ? gate.supabase.from("project_staff").select("worker_id, role").eq("project_id", project.id) : Promise.resolve({ data: [], error: null }),
      project && gate.access.role !== "superadmin"
        ? gate.supabase.from("project_members").select("member_role").eq("project_id", project.id).eq("user_id", gate.user.id).maybeSingle()
        : Promise.resolve({ data: { member_role: "admin" }, error: null }),
    ]);
    const stampMid = rows.error && /source|shift_kind|admin_edit|schema cache|column/i.test(rows.error.message)
      ? await (() => {
          let fallback = gate.supabase.from("attendance").select("id, project_id, worker_id, work_date, status, start_time, end_time, note, checked_by, checked_at, source, shift_kind").order("work_date", { ascending: false }).limit(400);
          if (project) fallback = fallback.eq("project_id", project.id);
          if (/^\d{4}-\d{2}$/.test(month)) fallback = fallback.gte("work_date", `${month}-01`).lt("work_date", monthEnd(month));
          return fallback;
        })()
      : rows;
    const stampRows = stampMid.error && /source|shift_kind|schema cache|column/i.test(stampMid.error.message)
      ? await (() => {
          let fallback = gate.supabase.from("attendance").select("id, project_id, worker_id, work_date, status, start_time, end_time, note, checked_by, checked_at").order("work_date", { ascending: false }).limit(400);
          if (project) fallback = fallback.eq("project_id", project.id);
          if (/^\d{4}-\d{2}$/.test(month)) fallback = fallback.gte("work_date", `${month}-01`).lt("work_date", monthEnd(month));
          return fallback;
        })()
      : stampMid;
    if (stampRows.error) return jsonError(stampRows.error.message, 400);
    if (member.error) return jsonError(member.error.message, 400);
    if (project && !member.data) return jsonError("Bạn không được xem chấm công công trình này.", 403);
    const staffMissing = Boolean(staff.error && /project_staff|schema cache|does not exist/i.test(staff.error.message));
    if (staff.error && !staffMissing) return jsonError(staff.error.message, 400);
    const staffRows = staffMissing ? [] : ((staff.data || []) as { worker_id: string; role: string }[]);
    const boardRows = ((stampRows.data || []) as Row[]).filter((row) => workerBoardStamp(row));
    const markedIds = boardRows.map((row) => row.worker_id);
    const wanted = [...new Set([...staffRows.map((row) => row.worker_id), ...markedIds])];
    const workerQuery = !project || staffMissing
      ? gate.supabase.from("workers").select("id, full_name, role_title, crew_id, kind").order("full_name")
      : wanted.length
        ? gate.supabase.from("workers").select("id, full_name, role_title, crew_id, kind").in("id", wanted)
        : Promise.resolve({ data: [], error: null });
    const workers = await workerQuery;
    const workerRows = workers.error && /kind|schema cache|column/i.test(workers.error.message)
      ? await (!project || staffMissing
        ? gate.supabase.from("workers").select("id, full_name, role_title, crew_id").order("full_name")
        : wanted.length
          ? gate.supabase.from("workers").select("id, full_name, role_title, crew_id").in("id", wanted)
          : Promise.resolve({ data: [], error: null }))
      : workers;
    if (workerRows.error) return jsonError(workerRows.error.message, 400);
    const people = (workerRows.data || []) as { id: string; full_name: string; role_title: string | null; crew_id: string | null; kind?: string | null }[];
    const assigned = Boolean(project) && !staff.error;
    const assignedRole = new Map(staffRows.map((row) => [row.worker_id, row.role]));
    const names = new Map(people.map((row) => [row.id, row]));
    const marks = await loadShiftMarks(gate.supabase);
    const lines = boardRows.map((row) => {
      const start = row.start_time ? String(row.start_time).slice(0, 5) : "";
      const end = row.end_time ? String(row.end_time).slice(0, 5) : "";
      const status = row.status === "Vắng" ? "Vắng" : row.admin_edit ? row.status : shiftCredit({ start, end, date: String(row.work_date).slice(0, 10), marks });
      const next = { ...row, status, start_time: start, end_time: end };
      return {
        ...next,
        worker_name: names.get(row.worker_id)?.full_name || "",
        role_title: names.get(row.worker_id)?.role_title || "",
        ...markOf(next),
      };
    });
    const totals = lines.reduce(
      (sum, line) => {
        sum.workedHours += line.workedHours;
        sum.overtimeHours += line.overtimeHours;
        if (line.late) sum.late += 1;
        if (line.status !== "Vắng" && !line.checked_at) sum.open += 1;
        return sum;
      },
      { workedHours: 0, overtimeHours: 0, late: 0, open: 0, rows: lines.length },
    );
    totals.workedHours = hours(totals.workedHours * 60);
    totals.overtimeHours = hours(totals.overtimeHours * 60);
    const marked = new Set(lines.map((line) => line.worker_id));
    const roster = assigned ? people.filter((person) => assignedRole.has(person.id) || marked.has(person.id)) : people;
    const memberRole = (member.data as { member_role?: string } | null)?.member_role || "";
    const canCheck = gate.access.role === "superadmin" || gate.access.duties.includes("kiem_soat") || (Boolean(project) && memberRole === "admin");
    return NextResponse.json({
      rows: lines,
      totals,
      canCheck,
      assigned,
      workers: roster.map((person) => ({
        id: person.id,
        full_name: person.full_name,
        role_title: person.role_title,
        role: assignedRole.get(person.id) || (person.kind === "ky_su" ? "ky_su" : "nhan_cong"),
      })),
      on_site: assigned
        ? staffRows.map((row) => row.worker_id)
        : onSiteIds(people, lines.map((line) => line.worker_id), (jobs.data || []) as { crew_id: string | null }[]),
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được chấm công.", 400);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.kind === "check") return confirmRow(body);
  const gate = await requireAnyDuty(["thi_cong", "kiem_soat", "quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const marks = Array.isArray(body?.marks) ? body.marks as Record<string, unknown>[] : [body || {}];
  try {
    const project = await projectByCode(gate.supabase, String(body?.project_code || marks[0]?.project_code || ""), gate.user.id);
    if (!project) return jsonError("Chọn công trình và người.", 400);
    if (!(await memberOrAdmin(gate.supabase, gate.user.id, gate.access.role, project.id))) {
      return jsonError("Bạn không được chấm công công trình này.", 403);
    }
    const errors: string[] = [];
    await Promise.all(marks.map(async (mark) => {
      const message = await applyMark(gate.supabase, gate.user.id, project.id, {
        ...mark,
        work_date: mark.work_date || body?.work_date,
      });
      if (message) errors.push(message);
    }));
    if (!Array.isArray(body?.marks)) {
      if (errors[0]) return jsonError(errors[0], 400);
      return NextResponse.json({ ok: true });
    }
    if (errors.length && errors.length === marks.length) return jsonError(errors.join(" "), 400);
    return NextResponse.json({ ok: errors.length === 0, errors });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được chấm công.", 400);
  }
}

async function applyMark(supabase: Db, userId: string, projectId: string, body: Record<string, unknown>) {
  const workDate = String(body.work_date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) return "Chọn ngày công.";
  if (!body.worker_id) return "Chọn công trình và người.";
  const closed = await supabase.from("attendance_closes").select("period").eq("period", workDate.slice(0, 7)).maybeSingle();
  if (closed.data) return "Tháng này đã chốt. Không chấm thêm.";
  const absent = String(body.status || "") === "Vắng";
  const start = String(body.start_time || "").trim();
  const end = String(body.end_time || "").trim();
  const note = String(body.note || "").trim();
  if (!absent) {
    try {
      workShift(start, end);
    } catch (err) {
      return err instanceof Error ? err.message : "Giờ không hợp lệ.";
    }
    if (noteRequired(end) && !note) return "Tan ca trước 16:30 cần ghi chú.";
  }
  const workerId = String(body.worker_id);
  const prior = await supabase
    .from("attendance")
    .select("id, project_id, start_time, end_time, status, source, shift_kind")
    .eq("worker_id", workerId)
    .eq("work_date", workDate);
  const priorRows = prior.error && /source|shift_kind|schema cache|column/i.test(prior.error.message)
    ? await supabase
      .from("attendance")
      .select("id, project_id, start_time, end_time, status")
      .eq("worker_id", workerId)
      .eq("work_date", workDate)
    : prior;
  if (priorRows.error) return priorRows.error.message;
  const existing = ((priorRows.data || []) as { id: string; project_id: string; start_time: string | null; end_time: string | null; status: string; source?: string | null; shift_kind?: string | null }[]).filter((row) => workerBoardStamp(row));
  const clock = (value: string | null) => (value ? String(value).slice(0, 5) : "");
  const patch = {
    status: absent ? "Vắng" : shiftCredit({ start, end }),
    start_time: absent ? null : start,
    end_time: absent ? null : end,
    note: note || null,
    checked_by: null,
    checked_at: null,
  };
  if (!absent) {
    for (const row of existing) {
      if (row.status === "Vắng" || !clock(row.start_time) || !clock(row.end_time)) continue;
      if (!shiftsOverlap(start, end, clock(row.start_time), clock(row.end_time))) continue;
      if (row.project_id === projectId && clock(row.start_time) === start && clock(row.end_time) === end) {
        const updated = await supabase.from("attendance").update(patch).eq("id", row.id).select("id").single();
        return updated.error ? updated.error.message : "";
      }
      return "Giờ này trùng ca đã ghi.";
    }
  }
  const here = existing.filter((row) => row.project_id === projectId);
  const timedHere = here.filter((row) => row.status !== "Vắng" && clock(row.start_time));
  if (absent && timedHere.length > 1) return "Đã có nhiều ca. Không ghi vắng cả ngày.";
  const sameDay = absent ? timedHere[0] || here.find((row) => row.status === "Vắng") : here.find((row) => row.status === "Vắng");
  const saved = sameDay
    ? await supabase.from("attendance").update(patch).eq("id", sameDay.id).select("id").single()
    : await supabase.from("attendance").insert({
        project_id: projectId,
        worker_id: workerId,
        work_date: workDate,
        ...patch,
        created_by: userId,
      }).select("id").single();
  if (saved.error && /start_time|end_time|checked_by|schema cache|column/i.test(saved.error.message)) {
    return "Chưa có cột giờ công. Hãy chạy file SQL chấm công trên Supabase.";
  }
  if (saved.error && /duplicate|unique/i.test(saved.error.message)) {
    return "Một ngày đang chỉ lưu một ca. Hãy chạy file SQL chấm công nhiều ca trên Supabase.";
  }
  return saved.error ? saved.error.message : "";
}

async function confirmRow(body: Record<string, unknown>) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const found = await gate.supabase.from("attendance").select("id, project_id").eq("id", String(body.id || "")).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  const row = found.data as { id: string; project_id: string } | null;
  if (!row) return jsonError("Không có dòng chấm công này.", 404);
  const access = await loadAccess(gate.supabase, gate.user.id);
  const member = await gate.supabase.from("project_members").select("member_role").eq("project_id", row.project_id).eq("user_id", gate.user.id).maybeSingle();
  if (member.error) return jsonError(member.error.message, 400);
  const memberRole = (member.data as { member_role?: string } | null)?.member_role || "";
  const siteManager = access.role === "superadmin" || memberRole === "admin";
  if (!siteManager && !access.duties.includes("kiem_soat")) return jsonError("Bạn không được xác nhận giờ công trình này.", 403);
  if (!(await memberOrAdmin(gate.supabase, gate.user.id, access.role, row.project_id))) {
    return jsonError("Bạn không kiểm soát công trình này.", 403);
  }
  const saved = await gate.supabase.from("attendance").update({
    checked_by: gate.user.id,
    checked_at: new Date().toISOString(),
  }).eq("id", row.id).select("id").single();
  if (saved.error) return jsonError(saved.error.message, 400);
  return NextResponse.json(saved.data);
}

function onSiteIds(
  people: { id: string; crew_id: string | null }[],
  marked: string[],
  jobs: { crew_id: string | null }[],
) {
  const crews = new Set(jobs.map((job) => job.crew_id).filter((id): id is string => Boolean(id)));
  const seen = new Set(marked);
  return people.filter((person) => seen.has(person.id) || (person.crew_id && crews.has(person.crew_id))).map((person) => person.id);
}

function monthEnd(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, mon, 1));
  return next.toISOString().slice(0, 10);
}
