import { NextResponse } from "next/server";
import { workShift } from "@/lib/construction/rules";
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
    const [rows, workers] = await Promise.all([
      query,
      gate.supabase.from("workers").select("id, full_name, role_title"),
    ]);
    if (rows.error) return jsonError(rows.error.message, 400);
    if (workers.error) return jsonError(workers.error.message, 400);
    const names = new Map((workers.data as { id: string; full_name: string; role_title: string | null }[]).map((row) => [row.id, row]));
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
      workers: workers.data || [],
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
    const saved = await gate.supabase.from("attendance").upsert({
      project_id: project.id,
      worker_id: String(body.worker_id),
      work_date: workDate,
      status: absent ? "Vắng" : "Có mặt",
      start_time: absent ? null : start,
      end_time: absent ? null : end,
      note: String(body.note || "").trim() || null,
      created_by: gate.user.id,
      checked_by: null,
      checked_at: null,
    }, { onConflict: "worker_id,project_id,work_date" }).select("id").single();
    if (saved.error && /start_time|end_time|checked_by|schema cache|column/i.test(saved.error.message)) {
      return jsonError("Chưa có cột giờ công. Hãy chạy file SQL chấm công trên Supabase.", 400);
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

function monthEnd(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, mon, 1));
  return next.toISOString().slice(0, 10);
}
