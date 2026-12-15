import { NextResponse } from "next/server";
import { shiftsOverlap, workShift } from "@/lib/construction/rules";
import { jsonError, type Db } from "@/lib/data/field";
import { requireAnyDuty, requireDuty } from "@/lib/data/people";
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
  if (role === "admin") return true;
  const member = await supabase.from("project_members").select("project_id").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
  if (member.error) throw new Error(member.error.message);
  return Boolean(member.data);
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["thi_cong", "kiem_soat"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const code = url.searchParams.get("project") || "";
  const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);
  try {
    const project = code ? await projectByCode(gate.supabase, code, gate.user.id) : null;
    if (code && !project) return jsonError("Không tìm thấy công trình.", 404);
    if (project && !(await memberOrAdmin(gate.supabase, gate.user.id, gate.access.role, project.id))) {
      return jsonError("Bạn không được xem chấm công công trình này.", 403);
    }
    let query = gate.supabase.from("attendance").select("*").order("work_date", { ascending: false }).limit(400);
    if (project) query = query.eq("project_id", project.id);
    if (/^\d{4}-\d{2}$/.test(month)) {
      query = query.gte("work_date", `${month}-01`).lt("work_date", monthEnd(month));
    }
    const [rows, workers, jobs] = await Promise.all([
      query,
      gate.supabase.from("workers").select("id, full_name, role_title, crew_id").order("full_name"),
      project ? gate.supabase.from("crew_jobs").select("crew_id").eq("project_id", project.id) : Promise.resolve({ data: [], error: null }),
    ]);
    if (rows.error) return jsonError(rows.error.message, 400);
    if (workers.error) return jsonError(workers.error.message, 400);
    const people = (workers.data || []) as { id: string; full_name: string; role_title: string | null; crew_id: string | null }[];
    const names = new Map(people.map((row) => [row.id, row]));
    const lines = ((rows.data || []) as Row[]).map((row) => ({
      ...row,
      start_time: row.start_time ? String(row.start_time).slice(0, 5) : "",
      end_time: row.end_time ? String(row.end_time).slice(0, 5) : "",
      worker_name: names.get(row.worker_id)?.full_name || "",
      role_title: names.get(row.worker_id)?.role_title || "",
      ...markOf(row),
    }));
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
    return NextResponse.json({
      rows: lines,
      totals,
      canCheck: gate.access.role === "admin" || gate.access.duties.includes("kiem_soat"),
      workers: people.map(({ id, full_name, role_title }) => ({ id, full_name, role_title })),
      on_site: onSiteIds(people, lines.map((line) => line.worker_id), (jobs.data || []) as { crew_id: string | null }[]),
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được chấm công.", 400);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.kind === "check") return confirmRow(body);
  const gate = await requireAnyDuty(["thi_cong", "kiem_soat"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const workDate = String(body?.work_date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) return jsonError("Chọn ngày công.", 400);
  const absent = String(body?.status || "") === "Vắng";
  const start = String(body?.start_time || "").trim();
  const end = String(body?.end_time || "").trim();
  if (!absent) {
    try {
      workShift(start, end);
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Giờ không hợp lệ.", 400);
    }
  }
  try {
    const project = await projectByCode(gate.supabase, String(body?.project_code || ""), gate.user.id);
    if (!project || !body?.worker_id) return jsonError("Chọn công trình và người.", 400);
    if (!(await memberOrAdmin(gate.supabase, gate.user.id, gate.access.role, project.id))) {
      return jsonError("Bạn không được chấm công công trình này.", 403);
    }
    const workerId = String(body.worker_id);
    const prior = await gate.supabase
      .from("attendance")
      .select("id, project_id, start_time, end_time, status")
      .eq("worker_id", workerId)
      .eq("work_date", workDate);
    if (prior.error) return jsonError(prior.error.message, 400);
    const existing = (prior.data || []) as { id: string; project_id: string; start_time: string | null; end_time: string | null; status: string }[];
    const clock = (value: string | null) => (value ? String(value).slice(0, 5) : "");
    const patch = {
      status: absent ? "Vắng" : "Có mặt",
      start_time: absent ? null : start,
      end_time: absent ? null : end,
      note: String(body.note || "").trim() || null,
      checked_by: null,
      checked_at: null,
    };
    if (!absent) {
      for (const row of existing) {
        if (row.status === "Vắng" || !clock(row.start_time) || !clock(row.end_time)) continue;
        if (!shiftsOverlap(start, end, clock(row.start_time), clock(row.end_time))) continue;
        if (row.project_id === project.id && clock(row.start_time) === start && clock(row.end_time) === end) {
          const updated = await gate.supabase.from("attendance").update(patch).eq("id", row.id).select("id").single();
          if (updated.error) return jsonError(updated.error.message, 400);
          return NextResponse.json(updated.data);
        }
        return jsonError("Giờ này trùng ca đã ghi.", 400);
      }
    }
    const here = existing.filter((row) => row.project_id === project.id);
    const timedHere = here.filter((row) => row.status !== "Vắng" && clock(row.start_time));
    if (absent && timedHere.length > 1) return jsonError("Đã có nhiều ca. Không ghi vắng cả ngày.", 400);
    const sameDay = absent ? timedHere[0] || here.find((row) => row.status === "Vắng") : here.find((row) => row.status === "Vắng");
    const saved = sameDay
      ? await gate.supabase.from("attendance").update(patch).eq("id", sameDay.id).select("id").single()
      : await gate.supabase.from("attendance").insert({
          project_id: project.id,
          worker_id: workerId,
          work_date: workDate,
          ...patch,
          created_by: gate.user.id,
        }).select("id").single();
    if (saved.error && /start_time|end_time|checked_by|schema cache|column/i.test(saved.error.message)) {
      return jsonError("Chưa có cột giờ công. Hãy chạy file SQL chấm công trên Supabase.", 400);
    }
    if (saved.error && /duplicate|unique/i.test(saved.error.message)) {
      return jsonError("Một ngày đang chỉ lưu một ca. Hãy chạy file SQL chấm công nhiều ca trên Supabase.", 400);
    }
    if (saved.error) return jsonError(saved.error.message, 400);
    return NextResponse.json(saved.data);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được chấm công.", 400);
  }
}

async function confirmRow(body: Record<string, unknown>) {
  const gate = await requireDuty("kiem_soat");
  if (!gate.user || !gate.supabase) return gate.response;
  const found = await gate.supabase.from("attendance").select("id, project_id").eq("id", String(body.id || "")).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  const row = found.data as { id: string; project_id: string } | null;
  if (!row) return jsonError("Không có dòng chấm công này.", 404);
  if (!(await memberOrAdmin(gate.supabase, gate.user.id, gate.access.role, row.project_id))) {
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
