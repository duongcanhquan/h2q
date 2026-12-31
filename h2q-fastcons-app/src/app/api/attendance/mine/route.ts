import { NextResponse } from "next/server";
import { clockCustomers, gpsCheckText, gpsMark, isPunchKind, nextPunch, clockNowHoChiMinh, noteOffered, noteRequired, staffDayFromPunches, staffOvertimeMinutes } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { clockAccuracyOk, clockFixOf, isGpsFail } from "@/lib/geo/clock-gate";
import { editedOnlyStamps, fillMonthDays, monthEnd } from "@/lib/construction/month-staff";
import { leaveSplit, type LeaveDay, type LeaveRow } from "@/lib/construction/leave";
import { mapPoint } from "@/lib/construction/supplier-catalog";
import { geofenceRing, jsonError, requireUser, type Db } from "@/lib/data/field";
import { assignedIds, loadAccess, seesProject } from "@/lib/data/people";
import { loadPaySetup, loadShiftMarks } from "@/lib/data/pay";
import { marksFromSetup } from "@/lib/construction/pay-setup";
import { khoiOfWorker } from "@/lib/data/khoi-read";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

function missingSql(message: string) {
  return /staff_punches|staff_punch_gps|attendance_closes|admin_edit|note|customer_id|site_lat|schema cache|does not exist|column/i.test(message);
}

function missingLocation(message: string) {
  return /site_lat|site_lng|clock_radius_m|map_url|customer_id|schema cache|column/i.test(message);
}

async function workerOf(supabase: Db, profileId: string) {
  const db = gpsWriter(supabase);
  const found = await db.from("workers").select("id, full_name").eq("profile_id", profileId).limit(1);
  const existing = ((found.data || []) as { id: string; full_name: string }[])[0];
  if (existing) return existing;
  const profile = await db.from("profiles").select("full_name, email").eq("id", profileId).maybeSingle();
  const person = profile.data as { full_name?: string | null; email?: string | null } | null;
  const fullName = person?.full_name || person?.email || "Nhân viên";
  let inserted = await db.from("workers").insert({
    full_name: fullName,
    role_title: "Nhân viên",
    kind: "ky_su",
    profile_id: profileId,
  }).select("id, full_name").single();
  if (inserted.error && /kind|schema cache|column/i.test(inserted.error.message)) {
    inserted = await db.from("workers").insert({
      full_name: fullName,
      role_title: "Nhân viên",
      profile_id: profileId,
    }).select("id, full_name").single();
  }
  if (inserted.error || !inserted.data) return null;
  return inserted.data as { id: string; full_name: string };
}

async function monthClosed(supabase: Db, period: string) {
  const closed = await supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
  if (closed.error && missingSql(closed.error.message)) return false;
  if (closed.error) throw new Error(closed.error.message);
  return Boolean(closed.data);
}

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const today = todayInHoChiMinh();
    const url = new URL(request.url);
    const period = url.searchParams.get("period") || today.slice(0, 7);
    const wantMonth = url.searchParams.get("month") === "1";
    const [worker, sites] = await Promise.all([
      workerOf(gate.supabase, gate.user.id),
      wantMonth ? Promise.resolve([] as Awaited<ReturnType<typeof clockSites>>) : clockSites(gate.supabase, gate.user.id),
    ]);
    if (wantMonth) {
      const [punched, leaveByDate] = worker
        ? await Promise.all([monthOf(gate.supabase, worker.id, period), leaveDaysOf(gate.supabase, worker.id, period)])
        : [[], new Map<string, LeaveDay>()];
      return NextResponse.json({
        month: fillMonthDays(period, today, punched).map((day) => {
          const hit = leaveByDate.get(day.work_date);
          return hit ? { ...day, missing: false, leave: hit.note } : day;
        }),
        closed: await monthClosed(gate.supabase, period),
      });
    }
    if (!worker) {
      return NextResponse.json({
        worker: null,
        today,
        sites,
        punches: [],
        next: "vao",
        day: staffDayFromPunches([]),
        otMinutes: 0,
        closed: false,
        month: [],
        sql: "Chưa gắn được hồ sơ nhân viên. Nhờ nhân sự gắn tài khoản với hồ sơ.",
      });
    }
    const [punches, khoi, setup, closed] = await Promise.all([
      gpsWriter(gate.supabase).from("staff_punches").select("id, kind, clock_hm, review_status, work_date, project_id, customer_id, note").eq("worker_id", worker.id).eq("work_date", today).order("punched_at"),
      khoiOfWorker(gate.supabase, worker.id),
      loadPaySetup(gate.supabase),
      monthClosed(gate.supabase, today.slice(0, 7)),
    ]);
    const punchRows = punches.error && missingSql(punches.error.message)
      ? await gpsWriter(gate.supabase).from("staff_punches").select("id, kind, clock_hm, review_status, work_date, project_id, note").eq("worker_id", worker.id).eq("work_date", today).order("punched_at")
      : punches;
    const punchPlain = punchRows.error && missingSql(punchRows.error.message)
      ? await gpsWriter(gate.supabase).from("staff_punches").select("id, kind, clock_hm, review_status, work_date, project_id").eq("worker_id", worker.id).eq("work_date", today).order("punched_at")
      : punchRows;
    if (punchPlain.error && missingSql(punchPlain.error.message)) {
      return NextResponse.json({ worker, today, sites, punches: [], next: "vao", day: staffDayFromPunches([]), otMinutes: 0, closed: false, month: [], sql: "Chưa chạy file SQL chấm nhân viên trên Supabase." });
    }
    if (punchPlain.error) return jsonError(punchPlain.error.message, 400);
    const rows = (punchPlain.data || []) as { id: string; kind: string; clock_hm: string; review_status: string; work_date: string; project_id: string; customer_id?: string | null; note?: string | null }[];
    const marks = marksFromSetup(setup);
    const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: String(row.clock_hm).slice(0, 5), review: row.review_status })), { date: today, khoi, marks });
    return NextResponse.json({
      worker,
      today,
      sites,
      marks,
      punches: rows.map((row) => ({ id: row.id, kind: row.kind, at: String(row.clock_hm).slice(0, 5), review: row.review_status, project_id: row.project_id, customer_id: row.customer_id || "", note: row.note || "" })),
      next: nextPunch(rows.map((row) => row.kind)),
      day,
      otMinutes: staffOvertimeMinutes(day),
      closed,
      month: [],
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được chấm công.", 400);
  }
}

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind || "");
  if (kind === "tang_ca_vao" || kind === "tang_ca_ra") return jsonError("Làm thêm gửi bằng Đăng ký làm thêm, không chấm tăng ca.", 400);
  if (!isPunchKind(kind)) return jsonError("Chọn vào ca hoặc tan ca.", 400);
  try {
    const worker = await workerOf(gate.supabase, gate.user.id);
    if (!worker) return jsonError("Chưa gắn được hồ sơ nhân viên. Nhờ nhân sự gắn tài khoản với hồ sơ.", 400);
    const today = todayInHoChiMinh();
    if (await monthClosed(gate.supabase, today.slice(0, 7))) return jsonError("Tháng này đã chốt. Không chấm thêm.", 400);
    const picked = await clockTarget(gate.supabase, gate.user.id, body);
    if ("error" in picked) return jsonError(picked.error, picked.status);
    const customer = picked.customer;
    const punchDb = gpsWriter(gate.supabase);
    const customerUuid = customer && /^[0-9a-f-]{36}$/i.test(customer.id) ? customer.id : "";
    const listed = await punchDb.from("staff_punches").select("id, kind, clock_hm, review_status, punched_at, project_id").eq("worker_id", worker.id).eq("work_date", today).order("punched_at");
    if (listed.error) return jsonError(missingSql(listed.error.message) ? "Chưa chạy file SQL chấm nhân viên trên Supabase." : listed.error.message, 400);
    const prior = (listed.data || []) as { id: string; kind: string; clock_hm: string; review_status: string; punched_at: string; project_id: string }[];
    const projectId = prior[0]?.project_id || picked.project.id;
    const expect = nextPunch(prior.map((row) => row.kind));
    if (expect !== kind) return jsonError(expect ? `Bước tiếp theo là ${labelOf(expect)}.` : "Hôm nay đã chấm đủ.", 400);
    const clock = clockNowHoChiMinh();
    const fix = clockFixOf(body);
    if (fix && !clockAccuracyOk(fix.accuracy)) {
      const device = body?.device === "dien_thoai" || body?.device === "may_tinh" ? body.device : "";
      await punchDb.from("staff_gps_fails").insert({
        worker_id: worker.id,
        project_id: projectId,
        work_date: today,
        kind,
        clock_hm: clock,
        reason: "sai_so",
        device,
      });
      return jsonError("Vị trí sai số quá lớn nên chưa ghi công. Bật vị trí chính xác, ra gần cửa sổ rồi thử lại.", 400);
    }
    if (!fix) {
      const device = body?.device === "dien_thoai" || body?.device === "may_tinh" ? body.device : "";
      // Trùng cùng lý do trong ngày thì bỏ qua, giữ lần đầu. Chưa có bảng vẫn chặn như thường.
      await punchDb.from("staff_gps_fails").insert({
        worker_id: worker.id,
        project_id: projectId,
        work_date: today,
        kind,
        clock_hm: clock,
        reason: isGpsFail(body?.gps_fail) ? body.gps_fail : "khong_gui",
        device,
      });
      return jsonError("Chưa có vị trí nên chưa ghi công. Bật định vị, cho phép dùng vị trí rồi thử lại. Nếu vẫn lỗi, đóng hẳn trang và mở lại.", 400);
    }
    const note = String(body?.note || "").trim();
    const marks = await loadShiftMarks(gate.supabase);
    if (kind === "tan" && noteRequired(clock, marks) && !note) return jsonError(`Tan ca trước ${marks.fullLeave} cần ghi chú.`, 400);
    let inserted = await punchDb.from("staff_punches").insert({
      worker_id: worker.id,
      project_id: projectId,
      customer_id: customerUuid || null,
      work_date: today,
      kind,
      clock_hm: clock,
      created_by: gate.user.id,
      note: kind === "tan" && noteOffered(clock, marks) ? note || null : null,
    }).select("id").single();
    if (inserted.error && /customer_id|note|schema cache|column/i.test(inserted.error.message)) {
      inserted = await punchDb.from("staff_punches").insert({
        worker_id: worker.id,
        project_id: projectId,
        work_date: today,
        kind,
        clock_hm: clock,
        created_by: gate.user.id,
        note: kind === "tan" && noteOffered(clock, marks) ? note || null : null,
      }).select("id").single();
    }
    if (inserted.error && /note|schema cache|column/i.test(inserted.error.message)) {
      inserted = await punchDb.from("staff_punches").insert({
        worker_id: worker.id,
        project_id: projectId,
        work_date: today,
        kind,
        clock_hm: clock,
        created_by: gate.user.id,
      }).select("id").single();
    }
    if (inserted.error) return jsonError(/duplicate|unique/i.test(inserted.error.message) ? "Hôm nay đã chấm bước này rồi." : inserted.error.message, 400);
    const punchId = (inserted.data as { id: string }).id;
    const site = await gate.supabase.from("projects").select("geofence").eq("id", projectId).maybeSingle();
    const ring = geofenceRing((site.data as { geofence?: unknown } | null)?.geofence as never);
    const { lat, lng, accuracy } = fix;
    const lastGps = await previousFix(gate.supabase, prior);
    const mapped = customer?.site_lat != null && customer?.site_lng != null
      ? { lat: Number(customer.site_lat), lng: Number(customer.site_lng) }
      : mapPoint(customer?.map_url);
    const point = mapped
      ? { lat: mapped.lat, lng: mapped.lng, radius: Number(customer?.clock_radius_m) || 300 }
      : null;
    const mark = gpsMark({
      lat,
      lng,
      accuracy,
      ring,
      point,
      previous: lastGps,
      at: Date.now(),
    });
    const gpsDb = gpsWriter(gate.supabase);
    const gpsRow = {
      punch_id: punchId,
      lat,
      lng,
      accuracy,
      meters: mark.meters,
      flag: mark.flag,
      label: gpsCheckText({
        label: mark.label,
        factory: point,
        punch: { lat, lng },
      }),
    };
    let gps = await gpsDb.from("staff_punch_gps").insert(gpsRow);
    if (gps.error) gps = await gpsDb.from("staff_punch_gps").insert(gpsRow);
    const gpsLost = Boolean(gps.error && !/duplicate|unique/i.test(gps.error.message));
    if (gpsLost) {
      const undone = await gpsDb.from("staff_punches").delete().eq("id", punchId).select("id");
      if (!undone.error && (undone.data || []).length) return jsonError("Chưa lưu được vị trí nên chưa ghi công. Bấm thử lại.", 400);
    }
    try {
      await syncAttendance(gpsWriter(gate.supabase), gate.user.id, worker.id, projectId, today);
    } catch {
      try {
        await syncAttendance(gate.supabase, gate.user.id, worker.id, projectId, today);
      } catch {
        // Lần chấm đã lưu. Bảng tháng đọc từ staff_punches.
      }
    }
    return NextResponse.json({ ok: true, kind, at: clock, gps: gpsLost ? "thieu" : mark.flag });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không chấm được công.", 400);
  }
}

async function previousFix(supabase: Db, prior: { id: string; punched_at: string }[]) {
  const last = prior[prior.length - 1];
  if (!last) return null;
  const gps = await gpsWriter(supabase).from("staff_punch_gps").select("lat, lng").eq("punch_id", last.id).maybeSingle();
  const row = gps.data as { lat: number | null; lng: number | null } | null;
  if (!row || row.lat == null || row.lng == null) return null;
  return { lat: Number(row.lat), lng: Number(row.lng), at: new Date(last.punched_at).getTime() };
}

async function syncAttendance(supabase: Db, userId: string, workerId: string, projectId: string, workDate: string) {
  const listed = await supabase.from("staff_punches").select("kind, clock_hm, review_status, note").eq("worker_id", workerId).eq("work_date", workDate);
  const punchRows = listed.error && /note|schema cache|column/i.test(listed.error.message)
    ? await supabase.from("staff_punches").select("kind, clock_hm, review_status").eq("worker_id", workerId).eq("work_date", workDate)
    : listed;
  if (punchRows.error) throw new Error(punchRows.error.message);
  const punches = (punchRows.data || []) as { kind: string; clock_hm: string; review_status: string; note?: string | null }[];
  const khoi = await khoiOfWorker(supabase, workerId);
  const marks = await loadShiftMarks(supabase);
  const day = staffDayFromPunches(punches.map((row) => ({
    kind: row.kind as "vao",
    at: String(row.clock_hm).slice(0, 5),
    review: row.review_status,
  })), { date: workDate, khoi, marks });
  const note = punches.find((row) => row.kind === "tan")?.note || "";
  await upsertShift(supabase, userId, workerId, projectId, workDate, "ca", day.start, day.end, day.status, note);
  if (day.otStart || day.otEnd) {
    await upsertShift(supabase, userId, workerId, projectId, workDate, "tang_ca", day.otStart, day.otEnd, "Có mặt");
  }
}

async function upsertShift(
  supabase: Db,
  userId: string,
  workerId: string,
  projectId: string,
  workDate: string,
  shiftKind: "ca" | "tang_ca",
  start: string,
  end: string,
  status: string,
  note = "",
) {
  const found = await supabase.from("attendance").select("id, source, admin_edit").eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate).eq("shift_kind", shiftKind).limit(5);
  const fallback = found.error && /admin_edit|schema cache|column/i.test(found.error.message)
    ? await supabase.from("attendance").select("id, source").eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate).eq("shift_kind", shiftKind).limit(5)
    : found;
  const rows = (fallback.data || []) as { id: string; source?: string | null; admin_edit?: boolean | null }[];
  const own = rows.find((row) => row.source === "tu_cham");
  if (own?.admin_edit) return;
  if (fallback.error && /review_status|shift_kind|source|schema cache|column/i.test(fallback.error.message)) {
    const retry = await supabase.from("attendance").select("id").eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate).limit(1);
    if (retry.data?.[0]) {
      await supabase.from("attendance").update({ status, start_time: start || null, end_time: end || null }).eq("id", (retry.data[0] as { id: string }).id);
    }
    return;
  }
  if (fallback.error) throw new Error(fallback.error.message);
  const patch = {
    status,
    start_time: start || null,
    end_time: end || null,
    source: "tu_cham",
    shift_kind: shiftKind,
    review_status: "dong_y",
    checked_by: null,
    checked_at: null,
    note: note || null,
  };
  if (own) {
    const updated = await supabase.from("attendance").update(patch).eq("id", own.id);
    if (updated.error && /review_status|shift_kind|source|schema cache|column/i.test(updated.error.message)) {
      await supabase.from("attendance").update({ status, start_time: start || null, end_time: end || null }).eq("id", own.id);
    } else if (updated.error) throw new Error(updated.error.message);
    return;
  }
  const inserted = await supabase.from("attendance").insert({
    project_id: projectId,
    worker_id: workerId,
    work_date: workDate,
    created_by: userId,
    ...patch,
  });
  if (inserted.error && /review_status|shift_kind|source|schema cache|column/i.test(inserted.error.message)) {
    const retry = await supabase.from("attendance").insert({
      project_id: projectId,
      worker_id: workerId,
      work_date: workDate,
      created_by: userId,
      status,
      start_time: start || null,
      end_time: end || null,
    });
    if (retry.error) throw new Error(retry.error.message);
    return;
  }
  if (inserted.error) throw new Error(inserted.error.message);
}

async function monthOf(supabase: Db, workerId: string, period: string) {
  if (!/^\d{4}-\d{2}$/.test(period)) return [];
  const from = `${period}-01`;
  const to = monthEnd(period);
  const db = gpsWriter(supabase);
  const [punches, stamps, khoi, marks] = await Promise.all([
    db.from("staff_punches").select("kind, clock_hm, review_status, work_date, project_id, note").eq("worker_id", workerId).gte("work_date", from).lte("work_date", to).order("work_date", { ascending: false }),
    db.from("attendance").select("work_date, project_id, status, start_time, end_time, note, admin_edit, shift_kind, source").eq("worker_id", workerId).gte("work_date", from).lte("work_date", to),
    khoiOfWorker(supabase, workerId),
    loadShiftMarks(supabase),
  ]);
  const punchRows = punches.error && /note|schema cache|column/i.test(punches.error.message)
    ? await db.from("staff_punches").select("kind, clock_hm, review_status, work_date, project_id").eq("worker_id", workerId).gte("work_date", from).lte("work_date", to).order("work_date", { ascending: false })
    : punches;
  if (punchRows.error) return [];
  const stampRows = ((stamps.data || []) as { work_date: string; project_id: string; status: string; start_time: string | null; end_time: string | null; note: string | null; admin_edit?: boolean | null; shift_kind?: string | null; source?: string | null }[])
    .filter((row) => row.source === "tu_cham" && row.shift_kind !== "tang_ca");
  const grouped = new Map<string, { kind: string; clock_hm: string; review_status: string; work_date: string; project_id: string; note?: string | null }[]>();
  for (const row of (punchRows.data || []) as { kind: string; clock_hm: string; review_status: string; work_date: string; project_id: string; note?: string | null }[]) {
    const key = String(row.work_date).slice(0, 10);
    grouped.set(key, [...(grouped.get(key) || []), row]);
  }
  const editedOnly = editedOnlyStamps(stampRows, (row) => String(row.work_date).slice(0, 10), grouped.keys()).map((row) => ({
    work_date: String(row.work_date).slice(0, 10),
    project_id: row.project_id || "",
    start: String(row.start_time || "").slice(0, 5),
    end: String(row.end_time || "").slice(0, 5),
    status: row.status as ReturnType<typeof staffDayFromPunches>["status"],
    note: row.note || "",
    missing: false,
    otMinutes: 0,
  }));
  return [...[...grouped.entries()].map(([workDate, rows]) => {
    const projectId = rows[0]?.project_id || "";
    const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: String(row.clock_hm).slice(0, 5), review: row.review_status })), { date: workDate, khoi, marks });
    const stamp = stampRows.find((row) => String(row.work_date).slice(0, 10) === workDate && (row.admin_edit || row.project_id === projectId))
      || stampRows.find((row) => String(row.work_date).slice(0, 10) === workDate);
    const edited = Boolean(stamp?.admin_edit);
    return {
      work_date: workDate,
      project_id: projectId,
      start: edited ? String(stamp?.start_time || "").slice(0, 5) : day.start,
      end: edited ? String(stamp?.end_time || "").slice(0, 5) : day.end,
      status: edited ? stamp?.status || day.status : day.status,
      note: edited ? stamp?.note || "" : rows.find((row) => row.kind === "tan")?.note || stamp?.note || "",
      missing: edited ? false : day.missing,
      otMinutes: staffOvertimeMinutes(day),
    };
  }), ...editedOnly];
}

async function leaveDaysOf(supabase: Db, workerId: string, period: string) {
  if (!/^\d{4}-\d{2}$/.test(period)) return new Map<string, LeaveDay>();
  const from = `${period}-01`;
  const to = monthEnd(period);
  const [listed, khoi, holidays, marks] = await Promise.all([
    supabase.from("leave_requests").select("id, worker_id, date_from, date_to, part, reason, note, status").eq("worker_id", workerId).eq("status", "nhan").lte("date_from", to).gte("date_to", from),
    khoiOfWorker(supabase, workerId),
    supabase.from("pay_holidays").select("holiday_on").gte("holiday_on", from).lte("holiday_on", to),
    loadShiftMarks(supabase),
  ]);
  if (listed.error) return new Map<string, LeaveDay>();
  const rows = ((listed.data || []) as LeaveRow[]).map((row) => ({ ...row, date_from: String(row.date_from).slice(0, 10), date_to: String(row.date_to).slice(0, 10) }));
  return leaveSplit(rows, {
    from,
    to,
    khoi,
    holidays: ((holidays.error ? [] : holidays.data || []) as { holiday_on: string }[]).map((row) => String(row.holiday_on).slice(0, 10)),
    saturdayHalf: marks.officeSaturdayHalf !== false,
  }).byDate;
}

function labelOf(kind: string) {
  if (kind === "vao") return "Vào ca";
  if (kind === "tan") return "Tan ca";
  if (kind === "tang_ca_vao") return "Tăng ca vào";
  return "Kết thúc tăng ca";
}

type ClockSite = {
  id: string;
  name: string;
  project_id: string;
  project_code: string;
  site_lat: number | null;
  site_lng: number | null;
  clock_radius_m: number;
  map_url: string | null;
};

type ClockCustomerRow = {
  id: string;
  name: string;
  site_lat?: number | null;
  site_lng?: number | null;
  clock_radius_m?: number | null;
  map_url?: string | null;
};

async function clockSites(supabase: Db, userId: string): Promise<ClockSite[]> {
  const access = await loadAccess(supabase, userId);
  const office = access.role === "superadmin" || access.duties.includes("quan_ly");
  const scope = office ? null : await assignedIds(supabase, userId);
  const db = office ? gpsWriter(supabase) : supabase;
  const rich = await db.from("projects").select("id, code, name, customer, customer_id").order("name");
  const projects = rich.error && /customer_id|customer|schema cache|column/i.test(rich.error.message)
    ? await db.from("projects").select("id, code, name, customer").order("name")
    : rich;
  const plain = projects.error && /customer|schema cache|column/i.test(projects.error.message)
    ? await db.from("projects").select("id, code, name").order("name")
    : projects;
  if (plain.error) throw new Error(plain.error.message);
  const rows = ((plain.data || []) as { id: string; code: string; name: string; customer?: string | null; customer_id?: string | null }[])
    .filter((row) => seesProject(scope, row.id));
  const grouped = clockCustomers(rows);
  const ids = grouped.map((row) => row.id).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  let locations = new Map<string, ClockCustomerRow>();
  if (ids.length) {
    const found = await gpsWriter(supabase).from("customers").select("id, name, site_lat, site_lng, clock_radius_m, map_url").in("id", ids);
    const withGps = found.error && /map_url|schema cache|column/i.test(found.error.message)
      ? await gpsWriter(supabase).from("customers").select("id, name, site_lat, site_lng, clock_radius_m").in("id", ids)
      : found;
    const plainCustomers = withGps.error && missingLocation(withGps.error.message)
      ? await gpsWriter(supabase).from("customers").select("id, name").in("id", ids)
      : withGps;
    if (!plainCustomers.error) {
      locations = new Map(((plainCustomers.data || []) as ClockCustomerRow[]).map((row) => [row.id, row]));
    }
  }
  return grouped.map((row) => {
    const loc = locations.get(row.id);
    return {
      id: row.id,
      name: loc?.name || row.name,
      project_id: row.project_id,
      project_code: row.project_code,
      site_lat: loc?.site_lat == null ? null : Number(loc.site_lat),
      site_lng: loc?.site_lng == null ? null : Number(loc.site_lng),
      clock_radius_m: Number(loc?.clock_radius_m) || 300,
      map_url: loc?.map_url || null,
    };
  });
}

async function clockTarget(
  supabase: Db,
  userId: string,
  body: Record<string, unknown> | null,
): Promise<
  | { project: { id: string; code: string; name: string }; customer: ClockCustomerRow | null }
  | { error: string; status: number }
> {
  const sites = await clockSites(supabase, userId);
  const customerId = String(body?.customer_id || "").trim();
  const code = String(body?.project_code || "").trim();
  const site = customerId
    ? sites.find((row) => row.id === customerId)
    : sites.find((row) => row.project_code === code || row.id === code);
  if (!site) return { error: "Chọn địa điểm làm việc.", status: 400 };
  const found = await gpsWriter(supabase).from("projects").select("id, code, name").eq("id", site.project_id).maybeSingle();
  if (found.error) return { error: found.error.message, status: 400 };
  const project = found.data as { id: string; code: string; name: string } | null;
  if (!project) return { error: "Khách này chưa có công trình để ghi công.", status: 400 };
  const access = await loadAccess(supabase, userId);
  const office = access.role === "superadmin" || access.duties.includes("quan_ly");
  const member = await supabase.from("project_members").select("project_id").eq("project_id", project.id).eq("user_id", userId).maybeSingle();
  if (!office && !member.data) return { error: "Bạn chưa được giao khách hàng này.", status: 403 };
  return {
    project,
    customer: {
      id: site.id,
      name: site.name,
      site_lat: site.site_lat,
      site_lng: site.site_lng,
      clock_radius_m: site.clock_radius_m,
      map_url: site.map_url,
    },
  };
}

function gpsWriter(fallback: Db) {
  try {
    return createSupabaseAdmin();
  } catch {
    return fallback;
  }
}
