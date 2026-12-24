import { NextResponse } from "next/server";
import { hideGps, monthSummary, reviewCounts, staffDayFromPunches, staffOvertimeMinutes } from "@/lib/construction/staff-clock";
import type { Db } from "@/lib/data/field";
import { workShift } from "@/lib/construction/rules";
import { jsonError, requireUser } from "@/lib/data/field";
import { loadAccess, requirePeopleDesk } from "@/lib/data/people";

export const runtime = "nodejs";

const PERIOD = /^\d{4}-\d{2}$/;

function monthEnd(period: string) {
  const [year, mon] = period.split("-").map(Number);
  return new Date(Date.UTC(year, mon, 1)).toISOString().slice(0, 10);
}

function missingSql(message: string) {
  return /staff_punches|staff_punch_gps|attendance_closes|review_status|schema cache|does not exist|column/i.test(message);
}

export async function GET(request: Request) {
  const gate = await requirePeopleDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const period = url.searchParams.get("period") || "";
  if (!PERIOD.test(period)) return jsonError("Chọn tháng.", 400);
  const projectId = url.searchParams.get("project") || "";
  const group = url.searchParams.get("group") || "";
  const query = (url.searchParams.get("q") || "").trim().toLowerCase();
  const status = url.searchParams.get("status") || "";
  const seeGps = gate.access.role === "admin";
  try {
    const from = `${period}-01`;
    const to = monthEnd(period);
    const [punches, stamps, workers, projects, closed] = await Promise.all([
      gate.supabase.from("staff_punches").select("id, worker_id, project_id, work_date, kind, clock_hm, review_status").gte("work_date", from).lt("work_date", to).order("work_date", { ascending: false }),
      gate.supabase.from("attendance").select("id, worker_id, project_id, work_date, status, start_time, end_time, review_status, source, shift_kind").gte("work_date", from).lt("work_date", to),
      gate.supabase.from("workers").select("id, full_name, role_title, kind, profile_id"),
      gate.supabase.from("projects").select("id, code, name"),
      gate.supabase.from("attendance_closes").select("period, closed_at").eq("period", period).maybeSingle(),
    ]);
    if (punches.error && missingSql(punches.error.message)) return jsonError("Chưa chạy file SQL chấm nhân viên trên Supabase.", 400);
    if (punches.error) return jsonError(punches.error.message, 400);
    if (stamps.error && missingSql(stamps.error.message)) return jsonError("Chưa chạy file SQL chấm nhân viên trên Supabase.", 400);
    if (stamps.error) return jsonError(stamps.error.message, 400);
    if (workers.error) return jsonError(workers.error.message, 400);
    if (projects.error) return jsonError(projects.error.message, 400);
    const names = new Map(((workers.data || []) as { id: string; full_name: string; role_title: string | null; kind?: string | null; profile_id: string | null }[]).map((row) => [row.id, row]));
    const sites = new Map(((projects.data || []) as { id: string; code: string; name: string }[]).map((row) => [row.id, row]));
    const punchRows = (punches.data || []) as { id: string; worker_id: string; project_id: string; work_date: string; kind: string; clock_hm: string; review_status: string }[];
    let gpsOf = new Map<string, { flag: string; meters: number | null; accuracy: number | null; label: string }>();
    if (seeGps && punchRows.length) {
      const gps = await gate.supabase.from("staff_punch_gps").select("punch_id, flag, meters, accuracy, label").in("punch_id", punchRows.map((row) => row.id));
      if (gps.error && !missingSql(gps.error.message)) return jsonError(gps.error.message, 400);
      gpsOf = new Map(((gps.data || []) as { punch_id: string; flag: string; meters: number | null; accuracy: number | null; label: string }[]).map((row) => [row.punch_id, row]));
    }
    const staffDays = new Map<string, typeof punchRows>();
    for (const row of punchRows) {
      const key = `${row.worker_id}|${row.work_date}|${row.project_id}`;
      staffDays.set(key, [...(staffDays.get(key) || []), row]);
    }
    const staff = [...staffDays.entries()].map(([key, rows]) => {
      const [workerId, workDate, siteId] = key.split("|");
      const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: String(row.clock_hm).slice(0, 5), review: row.review_status })));
      const person = names.get(workerId || "");
      const site = sites.get(siteId || "");
      const punchesOut = rows.map((row) => {
        const gps = gpsOf.get(row.id);
        return hideGps({
          id: row.id,
          kind: row.kind,
          at: String(row.clock_hm).slice(0, 5),
          review: row.review_status,
          gpsFlag: gps?.flag || "",
          gpsMeters: gps?.meters ?? null,
          gpsAccuracy: gps?.accuracy ?? null,
          gpsLabel: gps?.label || "",
        }, seeGps);
      });
      const review = rows.some((row) => row.review_status === "phu_quyet") && rows.every((row) => row.review_status === "phu_quyet" || !reviewCounts(row.review_status))
        ? "phu_quyet"
        : rows.some((row) => row.review_status === "phu_quyet")
          ? "mot_phan"
          : "dong_y";
      return {
        id: key,
        group: "nhan_vien" as const,
        worker_id: workerId,
        worker_name: person?.full_name || "",
        role_title: person?.role_title || "",
        project_id: siteId,
        project_code: site?.code || "",
        project_name: site?.name || "",
        work_date: workDate,
        start: day.start,
        end: day.end,
        ot_start: day.otStart,
        ot_end: day.otEnd,
        ot_minutes: staffOvertimeMinutes(day),
        missing: day.missing,
        present: day.present,
        review,
        punches: punchesOut,
      };
    });
    const workerRows = ((stamps.data || []) as { id: string; worker_id: string; project_id: string; work_date: string; status: string; start_time: string | null; end_time: string | null; review_status?: string | null; source?: string | null; shift_kind?: string | null }[])
      .filter((row) => row.source !== "tu_cham" && row.shift_kind !== "tang_ca")
      .map((row) => {
        const person = names.get(row.worker_id);
        const site = sites.get(row.project_id);
        let ot = 0;
        if (row.status !== "Vắng" && row.start_time && row.end_time) {
          try {
            ot = workShift(String(row.start_time).slice(0, 5), String(row.end_time).slice(0, 5)).overtimeMinutes;
          } catch {
            ot = 0;
          }
        }
        return {
          id: row.id,
          group: "cong_nhan" as const,
          worker_id: row.worker_id,
          worker_name: person?.full_name || "",
          role_title: person?.role_title || "",
          project_id: row.project_id,
          project_code: site?.code || "",
          project_name: site?.name || "",
          work_date: String(row.work_date).slice(0, 10),
          start: row.start_time ? String(row.start_time).slice(0, 5) : "",
          end: row.end_time ? String(row.end_time).slice(0, 5) : "",
          ot_start: "",
          ot_end: "",
          ot_minutes: ot,
          missing: row.status !== "Vắng" && (!row.start_time || !row.end_time),
          present: row.status !== "Vắng",
          review: row.review_status === "phu_quyet" ? "phu_quyet" : "dong_y",
          punches: [],
        };
      });
    const all = [...staff, ...workerRows].filter((row) => {
      if (projectId && row.project_id !== projectId && row.project_code !== projectId) return false;
      if (group && row.group !== group) return false;
      if (query && !`${row.worker_name} ${row.project_name} ${row.project_code}`.toLowerCase().includes(query)) return false;
      if (status === "thieu" && !row.missing) return false;
      if (status === "tang_ca" && row.ot_minutes <= 0) return false;
      if (status === "phu_quyet" && row.review === "dong_y") return false;
      if (status === "lech" && !row.punches.some((punch) => "gpsFlag" in punch && (punch.gpsFlag === "lech" || punch.gpsFlag === "nghi_ao" || punch.gpsFlag === "thieu"))) return false;
      return true;
    });
    const summary = monthSummary(all.map((row) => ({
      workerId: row.worker_id || "",
      workDate: row.work_date || "",
      group: row.group,
      present: row.present && reviewCounts(row.review === "mot_phan" ? "dong_y" : row.review),
      missing: row.missing,
      otMinutes: row.ot_minutes,
      review: row.review === "phu_quyet" ? "phu_quyet" : "dong_y",
    })));
    return NextResponse.json({
      period,
      closed: Boolean(closed.data),
      canVeto: seeGps,
      seeGps,
      summary,
      rows: all,
      projects: [...sites.values()],
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được tổng kết tháng.", 400);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.kind === "close") return closeMonth(body);
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const access = await loadAccess(gate.supabase, gate.user.id);
  if (access.role !== "admin") return jsonError("Chỉ admin hệ thống mới phủ quyết.", 403);
  const review = body?.review === "phu_quyet" ? "phu_quyet" : "dong_y";
  const period = String(body?.period || "").slice(0, 7);
  try {
    if (/^\d{4}-\d{2}$/.test(period)) {
      const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
      if (closed.data) return jsonError("Tháng này đã chốt. Không phủ quyết thêm.", 400);
    }
    if (body?.punch_id) {
      const saved = await gate.supabase.from("staff_punches").update({
        review_status: review,
        reviewed_by: gate.user.id,
        reviewed_at: new Date().toISOString(),
      }).eq("id", String(body.punch_id)).select("id, worker_id, project_id, work_date").single();
      if (saved.error) return jsonError(saved.error.message, 400);
      const row = saved.data as { worker_id: string; project_id: string; work_date: string };
      await resyncStaffDay(gate.supabase, row.worker_id, row.project_id, String(row.work_date).slice(0, 10));
      return NextResponse.json(saved.data);
    }
    if (body?.attendance_id) {
      const saved = await gate.supabase.from("attendance").update({ review_status: review }).eq("id", String(body.attendance_id)).select("id").single();
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json(saved.data);
    }
    return jsonError("Chọn dòng cần duyệt.", 400);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được.", 400);
  }
}

async function resyncStaffDay(supabase: Db, workerId: string, projectId: string, workDate: string) {
  const listed = await supabase.from("staff_punches").select("kind, clock_hm, review_status").eq("worker_id", workerId).eq("work_date", workDate);
  if (listed.error) throw new Error(listed.error.message);
  const day = staffDayFromPunches(((listed.data || []) as { kind: string; clock_hm: string; review_status: string }[]).map((row) => ({
    kind: row.kind as "vao",
    at: String(row.clock_hm).slice(0, 5),
    review: row.review_status,
  })));
  await supabase.from("attendance").update({
    status: day.present ? "Có mặt" : "Vắng",
    start_time: day.start || null,
    end_time: day.end || null,
    review_status: day.present ? "dong_y" : "phu_quyet",
  }).eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate).eq("shift_kind", "ca");
  await supabase.from("attendance").update({
    start_time: day.otStart || null,
    end_time: day.otEnd || null,
    review_status: day.otStart && day.otEnd ? "dong_y" : "phu_quyet",
  }).eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate).eq("shift_kind", "tang_ca");
}

async function closeMonth(body: Record<string, unknown>) {
  const gate = await requirePeopleDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const period = String(body.period || "");
  if (!PERIOD.test(period)) return jsonError("Chọn tháng.", 400);
  const saved = await gate.supabase.from("attendance_closes").upsert({
    period,
    closed_by: gate.user.id,
    closed_at: new Date().toISOString(),
  }).select("period").single();
  if (saved.error) return jsonError(missingSql(saved.error.message) ? "Chưa chạy file SQL chấm nhân viên trên Supabase." : saved.error.message, 400);
  return NextResponse.json({ ok: true, period });
}
