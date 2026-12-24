import { NextResponse } from "next/server";
import { gpsMark, isPunchKind, nextPunch, clockNowHoChiMinh, noteOffered, noteRequired, staffDayFromPunches, staffOvertimeMinutes } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { geofenceRing, jsonError, requireUser, type Db } from "@/lib/data/field";
import { assignedIds, loadAccess, seesProject } from "@/lib/data/people";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

function missingSql(message: string) {
  return /staff_punches|staff_punch_gps|attendance_closes|admin_edit|note|schema cache|does not exist|column/i.test(message);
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
    const worker = await workerOf(gate.supabase, gate.user.id);
    const today = todayInHoChiMinh();
    const period = new URL(request.url).searchParams.get("period") || today.slice(0, 7);
    const sites = await clockSites(gate.supabase, gate.user.id);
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
    const punches = await gpsWriter(gate.supabase).from("staff_punches").select("id, kind, clock_hm, review_status, work_date, project_id, note").eq("worker_id", worker.id).eq("work_date", today).order("punched_at");
    const punchRows = punches.error && missingSql(punches.error.message)
      ? await gpsWriter(gate.supabase).from("staff_punches").select("id, kind, clock_hm, review_status, work_date, project_id").eq("worker_id", worker.id).eq("work_date", today).order("punched_at")
      : punches;
    if (punchRows.error && missingSql(punchRows.error.message)) {
      return NextResponse.json({ worker, today, sites, punches: [], next: "vao", day: staffDayFromPunches([]), otMinutes: 0, closed: false, month: [], sql: "Chưa chạy file SQL chấm nhân viên trên Supabase." });
    }
    if (punchRows.error) return jsonError(punchRows.error.message, 400);
    const rows = (punchRows.data || []) as { id: string; kind: string; clock_hm: string; review_status: string; work_date: string; project_id: string; note?: string | null }[];
    const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: String(row.clock_hm).slice(0, 5), review: row.review_status })));
    return NextResponse.json({
      worker,
      today,
      sites,
      punches: rows.map((row) => ({ id: row.id, kind: row.kind, at: String(row.clock_hm).slice(0, 5), review: row.review_status, project_id: row.project_id, note: row.note || "" })),
      next: nextPunch(rows.map((row) => row.kind)),
      day,
      otMinutes: staffOvertimeMinutes(day),
      closed: await monthClosed(gate.supabase, today.slice(0, 7)),
      month: await monthOf(gate.supabase, worker.id, period),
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
  if (!isPunchKind(kind)) return jsonError("Chọn vào ca, tan ca, tăng ca vào hoặc kết thúc tăng ca.", 400);
  try {
    const worker = await workerOf(gate.supabase, gate.user.id);
    if (!worker) return jsonError("Chưa gắn được hồ sơ nhân viên. Nhờ nhân sự gắn tài khoản với hồ sơ.", 400);
    const today = todayInHoChiMinh();
    if (await monthClosed(gate.supabase, today.slice(0, 7))) return jsonError("Tháng này đã chốt. Không chấm thêm.", 400);
    const code = String(body?.project_code || "").trim();
    if (!code) return jsonError("Chọn nhà máy hoặc công trình.", 400);
    const found = await gpsWriter(gate.supabase).from("projects").select("id, code, name").eq("code", code).maybeSingle();
    if (found.error) return jsonError(found.error.message, 400);
    const project = found.data as { id: string; code: string; name: string } | null;
    if (!project) return jsonError("Chọn nhà máy hoặc công trình.", 400);
    const access = await loadAccess(gate.supabase, gate.user.id);
    const office = access.role === "admin" || access.duties.includes("quan_ly");
    const member = await gate.supabase.from("project_members").select("project_id").eq("project_id", project.id).eq("user_id", gate.user.id).maybeSingle();
    if (!office && !member.data) return jsonError("Bạn chưa được giao nhà máy này.", 403);
    const punchDb = gpsWriter(gate.supabase);
    const listed = await punchDb.from("staff_punches").select("id, kind, clock_hm, review_status, punched_at").eq("worker_id", worker.id).eq("project_id", project.id).eq("work_date", today).order("punched_at");
    if (listed.error) return jsonError(missingSql(listed.error.message) ? "Chưa chạy file SQL chấm nhân viên trên Supabase." : listed.error.message, 400);
    const prior = (listed.data || []) as { id: string; kind: string; clock_hm: string; review_status: string; punched_at: string }[];
    const expect = nextPunch(prior.map((row) => row.kind));
    if (expect !== kind) return jsonError(expect ? `Bước tiếp theo là ${labelOf(expect)}.` : "Hôm nay đã chấm đủ.", 400);
    const clock = clockNowHoChiMinh();
    const note = String(body?.note || "").trim();
    if (kind === "tan" && noteRequired(clock) && !note) return jsonError("Tan ca trước 16:30 cần ghi chú.", 400);
    let inserted = await punchDb.from("staff_punches").insert({
      worker_id: worker.id,
      project_id: project.id,
      work_date: today,
      kind,
      clock_hm: clock,
      created_by: gate.user.id,
      note: kind === "tan" && noteOffered(clock) ? note || null : null,
    }).select("id").single();
    if (inserted.error && /note|schema cache|column/i.test(inserted.error.message)) {
      inserted = await punchDb.from("staff_punches").insert({
        worker_id: worker.id,
        project_id: project.id,
        work_date: today,
        kind,
        clock_hm: clock,
        created_by: gate.user.id,
      }).select("id").single();
    }
    if (inserted.error) return jsonError(inserted.error.message, 400);
    const punchId = (inserted.data as { id: string }).id;
    const site = await gate.supabase.from("projects").select("geofence").eq("id", project.id).maybeSingle();
    const ring = geofenceRing((site.data as { geofence?: unknown } | null)?.geofence as never);
    const lat = num(body?.lat);
    const lng = num(body?.lng);
    const accuracy = num(body?.accuracy);
    const lastGps = await previousFix(gate.supabase, prior);
    const mark = gpsMark({
      lat,
      lng,
      accuracy,
      ring,
      previous: lastGps,
      at: Date.now(),
    });
    const gpsDb = gpsWriter(gate.supabase);
    const gps = await gpsDb.from("staff_punch_gps").insert({
      punch_id: punchId,
      lat,
      lng,
      accuracy,
      meters: mark.meters,
      flag: mark.flag,
      label: mark.label,
    });
    try {
      await syncAttendance(gpsWriter(gate.supabase), gate.user.id, worker.id, project.id, today);
    } catch {
      try {
        await syncAttendance(gate.supabase, gate.user.id, worker.id, project.id, today);
      } catch {
        // Lần chấm đã lưu. Bảng tháng đọc từ staff_punches.
      }
    }
    return NextResponse.json({ ok: true, kind, at: clock, gps: gps.error ? "thieu" : mark.flag });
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
  const listed = await supabase.from("staff_punches").select("kind, clock_hm, review_status, note").eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate);
  const punchRows = listed.error && /note|schema cache|column/i.test(listed.error.message)
    ? await supabase.from("staff_punches").select("kind, clock_hm, review_status").eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate)
    : listed;
  if (punchRows.error) throw new Error(punchRows.error.message);
  const punches = (punchRows.data || []) as { kind: string; clock_hm: string; review_status: string; note?: string | null }[];
  const day = staffDayFromPunches(punches.map((row) => ({
    kind: row.kind as "vao",
    at: String(row.clock_hm).slice(0, 5),
    review: row.review_status,
  })));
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
  const [year, mon] = period.split("-").map(Number);
  const to = new Date(Date.UTC(year, mon, 1)).toISOString().slice(0, 10);
  const db = gpsWriter(supabase);
  const punches = await db.from("staff_punches").select("kind, clock_hm, review_status, work_date, project_id, note").eq("worker_id", workerId).gte("work_date", from).lt("work_date", to).order("work_date", { ascending: false });
  const punchRows = punches.error && /note|schema cache|column/i.test(punches.error.message)
    ? await db.from("staff_punches").select("kind, clock_hm, review_status, work_date, project_id").eq("worker_id", workerId).gte("work_date", from).lt("work_date", to).order("work_date", { ascending: false })
    : punches;
  if (punchRows.error) return [];
  const stamps = await db.from("attendance").select("work_date, project_id, status, start_time, end_time, note, admin_edit, shift_kind, source").eq("worker_id", workerId).gte("work_date", from).lt("work_date", to);
  const stampRows = ((stamps.data || []) as { work_date: string; project_id: string; status: string; start_time: string | null; end_time: string | null; note: string | null; admin_edit?: boolean | null; shift_kind?: string | null; source?: string | null }[])
    .filter((row) => row.source === "tu_cham" && row.shift_kind !== "tang_ca");
  const grouped = new Map<string, { kind: string; clock_hm: string; review_status: string; work_date: string; project_id: string; note?: string | null }[]>();
  for (const row of (punchRows.data || []) as { kind: string; clock_hm: string; review_status: string; work_date: string; project_id: string; note?: string | null }[]) {
    const key = `${String(row.work_date).slice(0, 10)}|${row.project_id}`;
    grouped.set(key, [...(grouped.get(key) || []), row]);
  }
  return [...grouped.entries()].map(([key, rows]) => {
    const [workDate, projectId] = key.split("|");
    const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: String(row.clock_hm).slice(0, 5), review: row.review_status })));
    const stamp = stampRows.find((row) => String(row.work_date).slice(0, 10) === workDate && row.project_id === projectId);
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
  });
}

function labelOf(kind: string) {
  if (kind === "vao") return "Vào ca";
  if (kind === "tan") return "Tan ca";
  if (kind === "tang_ca_vao") return "Tăng ca vào";
  return "Kết thúc tăng ca";
}

function num(value: unknown) {
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}

async function clockSites(supabase: Db, userId: string) {
  const access = await loadAccess(supabase, userId);
  const office = access.role === "admin" || access.duties.includes("quan_ly");
  const scope = office ? null : await assignedIds(supabase, userId);
  const db = office ? gpsWriter(supabase) : supabase;
  const projects = await db.from("projects").select("id, code, name, customer, site_address").order("name");
  if (projects.error && /customer|site_address|schema cache|column/i.test(projects.error.message)) {
    const plain = await db.from("projects").select("id, code, name").order("name");
    if (plain.error) throw new Error(plain.error.message);
    return ((plain.data || []) as { id: string; code: string; name: string }[])
      .filter((row) => seesProject(scope, row.id))
      .map((row) => ({ ...row, customer: "", site_address: "" }));
  }
  if (projects.error) throw new Error(projects.error.message);
  const rows = ((projects.data || []) as { id: string; code: string; name: string; customer?: string | null; site_address?: string | null }[])
    .filter((row) => seesProject(scope, row.id))
    .map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      customer: row.customer || "",
      site_address: row.site_address || "",
    }));
  return rows;
}

function gpsWriter(fallback: Db) {
  try {
    return createSupabaseAdmin();
  } catch {
    return fallback;
  }
}
