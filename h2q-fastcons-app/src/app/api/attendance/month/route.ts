import { NextResponse } from "next/server";
import { gpsCheckText, gpsMark, hideGps, monthSummary, reviewCounts, shiftCredit, staffDayFromPunches, staffOvertimeMinutes, weekdayOf } from "@/lib/construction/staff-clock";
import { gpsFailLabel } from "@/lib/geo/clock-gate";
import { creditUnits, editedOnlyStamps, legacyOtClaims, monthEnd, staffMonthSummary } from "@/lib/construction/month-staff";
import { leaveSplit, type LeaveRow } from "@/lib/construction/leave";
import type { Db } from "@/lib/data/field";
import { reviewWriter } from "@/lib/data/review-writer";
import { workShift } from "@/lib/construction/rules";
import { foldSearch, mapPoint } from "@/lib/construction/supplier-catalog";
import { geofenceRing, jsonError, readPages, requireUser } from "@/lib/data/field";
import { loadAccess, requirePeopleDesk } from "@/lib/data/people";
import { loadPaySetup } from "@/lib/data/pay";
import { khoiByWorker, khoiOfWorker } from "@/lib/data/khoi-read";
import { marksFromSetup } from "@/lib/construction/pay-setup";
import { isKhoi, resolveKhoi } from "@/lib/construction/khoi";

export const runtime = "nodejs";

const PERIOD = /^\d{4}-\d{2}$/;

function missingSql(message: string) {
  return /staff_punches|staff_punch_gps|attendance_closes|review_status|admin_edit|schema cache|does not exist|column/i.test(message);
}

export async function GET(request: Request) {
  const gate = await requirePeopleDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const period = url.searchParams.get("period") || "";
  if (!PERIOD.test(period)) return jsonError("Chọn tháng.", 400);
  const projectId = url.searchParams.get("project") || "";
  const group = url.searchParams.get("group") || "";
  const query = foldSearch(url.searchParams.get("q") || "");
  const status = url.searchParams.get("status") || "";
  const seeGps = gate.access.role === "superadmin";
  const canReview = gate.access.role === "superadmin" || gate.access.duties.includes("nhan_su") || gate.access.duties.includes("duyet_cong");
  try {
    const from = `${period}-01`;
    const to = monthEnd(period);
    const [punches, stamps, workers, projects, closed, khoiOf, claims, rests, holidays, setup, leaves, gpsFails] = await Promise.all([
      readPages((start, end) => gate.supabase.from("staff_punches").select("id, worker_id, project_id, customer_id, work_date, kind, clock_hm, review_status, note").gte("work_date", from).lte("work_date", to).order("work_date", { ascending: false }).range(start, end)),
      readPages((start, end) => gate.supabase.from("attendance").select("id, worker_id, project_id, work_date, status, start_time, end_time, review_status, source, shift_kind, note, admin_edit").gte("work_date", from).lte("work_date", to).range(start, end)),
      readPages((start, end) => gate.supabase.from("workers").select("id, full_name, role_title, kind, profile_id").range(start, end)),
      gate.supabase.from("projects").select("id, code, name, customer, customer_id, geofence"),
      gate.supabase.from("attendance_closes").select("period, closed_at").eq("period", period).maybeSingle(),
      khoiByWorker(gate.supabase),
      readPages((start, end) => gate.supabase.from("staff_claims").select("id, worker_id, work_date, kind, project_id, note, time_from, time_to, hours, status, review_note, photo_1, photo_2").gte("work_date", from).lte("work_date", to).range(start, end)),
      gate.supabase.from("comp_rest").select("worker_id, rest_date, sunday_date").gte("sunday_date", from).lte("sunday_date", to),
      gate.supabase.from("pay_holidays").select("holiday_on").gte("holiday_on", from).lte("holiday_on", to),
      loadPaySetup(gate.supabase),
      readPages((start, end) => gate.supabase.from("leave_requests").select("id, worker_id, date_from, date_to, part, reason, note, status").eq("status", "nhan").lte("date_from", to).gte("date_to", from).range(start, end)),
      seeGps
        ? readPages((start, end) => gate.supabase.from("staff_gps_fails").select("id, worker_id, project_id, work_date, kind, clock_hm, reason, device").gte("work_date", from).lte("work_date", to).order("created_at", { ascending: false }).range(start, end))
        : Promise.resolve({ data: [], error: null }),
    ]);
    const claimPack = claims.error && /photo_1|photo_2/i.test(claims.error.message)
      ? await readPages((start, end) => gate.supabase.from("staff_claims").select("id, worker_id, work_date, kind, project_id, note, time_from, time_to, hours, status, review_note").gte("work_date", from).lte("work_date", to).range(start, end))
      : claims;
    const marks = marksFromSetup(setup);
    const punchNoted = punches.error && /customer_id|note|schema cache|column/i.test(punches.error.message)
      ? await gate.supabase.from("staff_punches").select("id, worker_id, project_id, work_date, kind, clock_hm, review_status, note").gte("work_date", from).lte("work_date", to).order("work_date", { ascending: false })
      : punches;
    const punchFirst = punchNoted.error && /note|schema cache|column/i.test(punchNoted.error.message)
      ? await gate.supabase.from("staff_punches").select("id, worker_id, project_id, work_date, kind, clock_hm, review_status").gte("work_date", from).lte("work_date", to).order("work_date", { ascending: false })
      : punchNoted;
    if (punchFirst.error && missingSql(punchFirst.error.message)) return jsonError("Chưa chạy file SQL chấm nhân viên trên Supabase.", 400);
    if (punchFirst.error) return jsonError(punchFirst.error.message, 400);
    const stampPack = stamps.error && missingSql(stamps.error.message)
      ? await gate.supabase.from("attendance").select("id, worker_id, project_id, work_date, status, start_time, end_time, review_status, source, shift_kind, note").gte("work_date", from).lte("work_date", to)
      : stamps;
    if (stampPack.error && missingSql(stampPack.error.message)) return jsonError("Chưa chạy file SQL chấm nhân viên trên Supabase.", 400);
    if (stampPack.error) return jsonError(stampPack.error.message, 400);
    if (workers.error) return jsonError(workers.error.message, 400);
    const projectRows = projects.error && /geofence|customer_id|customer|schema cache|column/i.test(projects.error.message)
      ? await gate.supabase.from("projects").select("id, code, name, customer, customer_id")
      : projects;
    const projectNamed = projectRows.error && /customer_id|customer|schema cache|column/i.test(projectRows.error.message)
      ? await gate.supabase.from("projects").select("id, code, name, customer")
      : projectRows;
    const projectPlain = projectNamed.error && /customer|schema cache|column/i.test(projectNamed.error.message)
      ? await gate.supabase.from("projects").select("id, code, name")
      : projectNamed;
    if (projectPlain.error) return jsonError(projectPlain.error.message, 400);
    const names = new Map(((workers.data || []) as { id: string; full_name: string; role_title: string | null; kind?: string | null; profile_id: string | null }[]).map((row) => [row.id, row]));
    const sites = new Map(((projectPlain.data || []) as { id: string; code: string; name: string; customer?: string | null; customer_id?: string | null; geofence?: unknown }[]).map((row) => [row.id, row]));
    const customers = [...new Map([...sites.values()].map((row) => {
      const name = (row.customer || "").trim() || row.name;
      const id = row.customer_id || name;
      return [id, { id, name }];
    })).values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
    const punchRows = (punchFirst.data || []) as { id: string; worker_id: string; project_id: string; customer_id?: string | null; work_date: string; kind: string; clock_hm: string; review_status: string; note?: string | null }[];
    const stampRows = (stampPack.data || []) as { id: string; worker_id: string; project_id: string; work_date: string; status: string; start_time: string | null; end_time: string | null; review_status?: string | null; source?: string | null; shift_kind?: string | null; note?: string | null; admin_edit?: boolean | null }[];
    let gpsOf = new Map<string, { lat: number | null; lng: number | null; flag: string; meters: number | null; accuracy: number | null; label: string }>();
    const factoryOf = new Map<string, { lat: number; lng: number; radius: number }>();
    const factoryByName = new Map<string, { lat: number; lng: number; radius: number }>();
    if (seeGps && punchRows.length) {
      const punchIds = punchRows.map((row) => row.id);
      const gpsRows: { punch_id: string; lat: number | null; lng: number | null; flag: string; meters: number | null; accuracy: number | null; label: string }[] = [];
      let gpsError = "";
      for (let at = 0; at < punchIds.length; at += 100) {
        const gps = await gate.supabase.from("staff_punch_gps").select("punch_id, lat, lng, accuracy, flag, meters, label").in("punch_id", punchIds.slice(at, at + 100));
        if (gps.error && !missingSql(gps.error.message)) {
          gpsError = gps.error.message;
          break;
        }
        gpsRows.push(...((gps.data || []) as typeof gpsRows));
      }
      if (gpsError) return jsonError(gpsError, 400);
      const located = await gate.supabase.from("customers").select("id, name, site_lat, site_lng, clock_radius_m, map_url");
      gpsOf = new Map(gpsRows.map((row) => [row.punch_id, row]));
      const locatedPlain = located.error && /map_url|schema cache|column/i.test(located.error.message)
        ? await gate.supabase.from("customers").select("id, name, site_lat, site_lng, clock_radius_m")
        : located;
      if (!locatedPlain.error) {
        for (const row of (locatedPlain.data || []) as { id: string; name: string; site_lat?: number | null; site_lng?: number | null; clock_radius_m?: number | null; map_url?: string | null }[]) {
          const mapped = row.site_lat != null && row.site_lng != null
            ? { lat: Number(row.site_lat), lng: Number(row.site_lng) }
            : mapPoint(row.map_url);
          if (!mapped) continue;
          const point = { lat: mapped.lat, lng: mapped.lng, radius: Number(row.clock_radius_m) || 300 };
          factoryOf.set(row.id, point);
          factoryByName.set(row.name.trim().toLocaleLowerCase("vi"), point);
        }
      }
    }
    const staffDays = new Map<string, typeof punchRows>();
    for (const row of punchRows) {
      const key = `${row.worker_id}|${String(row.work_date).slice(0, 10)}`;
      staffDays.set(key, [...(staffDays.get(key) || []), row]);
    }
    const punchedStaff = [...staffDays.entries()].map(([key, rows]) => {
      const [workerId, workDate] = key.split("|");
      const siteId = rows[0]?.project_id || "";
      const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: String(row.clock_hm).slice(0, 5), review: row.review_status })), { date: workDate, khoi: khoiOf.get(workerId || ""), marks });
      const stamp = stampRows.find((row) => row.worker_id === workerId && String(row.work_date).slice(0, 10) === workDate && row.source === "tu_cham" && row.shift_kind !== "tang_ca" && (row.admin_edit || row.project_id === siteId))
        || stampRows.find((row) => row.worker_id === workerId && String(row.work_date).slice(0, 10) === workDate && row.source === "tu_cham" && row.shift_kind !== "tang_ca");
      const edited = Boolean(stamp?.admin_edit);
      const person = names.get(workerId || "");
      const site = sites.get(siteId || "");
      const customerName = (site?.customer || "").trim() || site?.name || "";
      const punchesOut = rows.map((row) => {
        const gps = gpsOf.get(row.id);
        const site = sites.get(row.project_id);
        const factory = (row.customer_id && factoryOf.get(row.customer_id))
          || (site?.customer_id && factoryOf.get(site.customer_id))
          || factoryByName.get(((site?.customer || "").trim() || site?.name || "").toLocaleLowerCase("vi"))
          || null;
        const punchLat = gps?.lat == null ? null : Number(gps.lat);
        const punchLng = gps?.lng == null ? null : Number(gps.lng);
        const mark = gps
          ? gpsMark({
            lat: punchLat,
            lng: punchLng,
            accuracy: gps.accuracy == null ? null : Number(gps.accuracy),
            ring: geofenceRing(site?.geofence as never),
            point: factory,
          })
          : null;
        return hideGps({
          id: row.id,
          kind: row.kind,
          at: String(row.clock_hm).slice(0, 5),
          review: row.review_status,
          gpsFlag: mark?.flag || gps?.flag || "",
          gpsMeters: mark?.meters ?? gps?.meters ?? null,
          gpsAccuracy: gps?.accuracy ?? null,
          gpsLat: punchLat,
          gpsLng: punchLng,
          gpsLabel: mark
            ? gpsCheckText({
              label: mark.label,
              factory,
              punch: punchLat != null && punchLng != null ? { lat: punchLat, lng: punchLng } : null,
            })
            : gps?.label || "",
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
        project_ids: [...new Set(rows.map((row) => row.project_id))],
        project_code: site?.code || "",
        project_name: customerName,
        customer_id: site?.customer_id || "",
        work_date: workDate,
        start: edited ? String(stamp?.start_time || "").slice(0, 5) : day.start,
        end: edited ? String(stamp?.end_time || "").slice(0, 5) : day.end,
        ot_start: day.otStart,
        ot_end: day.otEnd,
        ot_minutes: staffOvertimeMinutes(day),
        missing: edited ? false : day.missing,
        present: edited ? stamp?.status !== "Vắng" : day.present,
        status: edited ? stamp?.status || day.status : day.status,
        note: edited ? stamp?.note || "" : rows.find((row) => row.kind === "tan")?.note || stamp?.note || "",
        attendance_id: stamp?.id || "",
        review,
        punches: punchesOut,
        leave: "",
        leaveClash: false,
        leaveOnly: false,
      };
    });
    const stampKey = (row: { worker_id?: string; work_date: string }) => `${row.worker_id}|${String(row.work_date).slice(0, 10)}`;
    const editedDays = editedOnlyStamps(stampRows, stampKey, staffDays.keys()).map((row): (typeof punchedStaff)[number] => {
      const person = names.get(row.worker_id);
      const site = sites.get(row.project_id);
      return {
        id: stampKey(row),
        group: "nhan_vien" as const,
        worker_id: row.worker_id,
        worker_name: person?.full_name || "",
        role_title: person?.role_title || "",
        project_id: row.project_id,
        project_ids: [row.project_id],
        project_code: site?.code || "",
        project_name: (site?.customer || "").trim() || site?.name || "",
        customer_id: site?.customer_id || "",
        work_date: String(row.work_date).slice(0, 10),
        start: String(row.start_time || "").slice(0, 5),
        end: String(row.end_time || "").slice(0, 5),
        ot_start: "",
        ot_end: "",
        ot_minutes: 0,
        missing: false,
        present: row.status !== "Vắng",
        status: row.status as (typeof punchedStaff)[number]["status"],
        note: row.note || "",
        attendance_id: row.id,
        review: row.review_status === "phu_quyet" ? "phu_quyet" : "dong_y",
        punches: [],
        leave: "",
        leaveClash: false,
        leaveOnly: false,
      };
    });
    if (editedDays.length) {
      punchedStaff.push(...editedDays);
      punchedStaff.sort((left, right) => String(right.work_date).localeCompare(String(left.work_date)));
    }
    const holidayList = ((holidays.error ? [] : holidays.data || []) as { holiday_on: string }[]).map((row) => String(row.holiday_on).slice(0, 10));
    const leaveRows = ((leaves.error ? [] : leaves.data || []) as LeaveRow[]).map((row) => ({ ...row, date_from: String(row.date_from).slice(0, 10), date_to: String(row.date_to).slice(0, 10) }));
    const workedOn = new Map(punchedStaff.map((row) => [`${row.worker_id}|${row.work_date}`, reviewCounts(row.review === "mot_phan" ? "dong_y" : row.review) ? creditUnits(row.status || "") : 0]));
    for (const stamp of stampRows) {
      const key = `${stamp.worker_id}|${String(stamp.work_date).slice(0, 10)}`;
      if (stamp.source !== "tu_cham" || !stamp.admin_edit || stamp.shift_kind === "tang_ca" || staffDays.has(key)) continue;
      workedOn.set(key, creditUnits(stamp.status || ""));
    }
    const leaveOf = new Map<string, ReturnType<typeof leaveSplit>>();
    for (const workerId of new Set(leaveRows.map((row) => row.worker_id))) {
      leaveOf.set(workerId, leaveSplit(leaveRows.filter((row) => row.worker_id === workerId), {
        from,
        to,
        khoi: khoiOf.get(workerId),
        holidays: holidayList,
        saturdayHalf: marks.officeSaturdayHalf !== false,
        workedOf: (date) => workedOn.get(`${workerId}|${date}`) || 0,
      }));
    }
    const markedStaff = punchedStaff.map((row) => {
      const hit = leaveOf.get(row.worker_id || "")?.byDate.get(row.work_date || "");
      return hit ? { ...row, missing: false, leave: hit.note, leaveClash: hit.clash } : row;
    });
    const leaveOnlyRows: typeof markedStaff = [];
    for (const [workerId, split] of leaveOf) {
      const person = names.get(workerId);
      if (!person || (!person.profile_id && person.kind === "nhan_cong")) continue;
      for (const [date, hit] of split.byDate) {
        if (workedOn.has(`${workerId}|${date}`)) continue;
        leaveOnlyRows.push({
          id: `${workerId}|${date}|nghi`,
          group: "nhan_vien" as const,
          worker_id: workerId,
          worker_name: person.full_name || "",
          role_title: person.role_title || "",
          project_id: "",
          project_ids: [],
          project_code: "",
          project_name: "",
          customer_id: "",
          work_date: date,
          start: "",
          end: "",
          ot_start: "",
          ot_end: "",
          ot_minutes: 0,
          missing: false,
          present: false,
          status: "Nghỉ" as (typeof markedStaff)[number]["status"],
          note: hit.rows.map((item) => item.note).filter(Boolean).join("; "),
          attendance_id: "",
          review: "dong_y",
          punches: [],
          leave: hit.note,
          leaveClash: hit.clash,
          leaveOnly: true,
        });
      }
    }
    const staff = [...markedStaff, ...leaveOnlyRows];
    const workerRows = stampRows
      .filter((row) => row.source !== "tu_cham" && row.shift_kind !== "tang_ca")
      .map((row) => {
        const person = names.get(row.worker_id);
        const site = sites.get(row.project_id);
        const customerName = (site?.customer || "").trim() || site?.name || "";
        const status = row.status === "Vắng" ? "Vắng" : row.admin_edit ? row.status : shiftCredit({ start: row.start_time ? String(row.start_time).slice(0, 5) : "", end: row.end_time ? String(row.end_time).slice(0, 5) : "", date: String(row.work_date).slice(0, 10), marks });
        let ot = 0;
        if (status !== "Vắng" && row.start_time && row.end_time) {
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
          project_ids: [row.project_id],
          project_code: site?.code || "",
          project_name: customerName,
          customer_id: site?.customer_id || "",
          work_date: String(row.work_date).slice(0, 10),
          start: row.start_time ? String(row.start_time).slice(0, 5) : "",
          end: row.end_time ? String(row.end_time).slice(0, 5) : "",
          ot_start: "",
          ot_end: "",
          ot_minutes: ot,
          missing: status !== "Vắng" && (!row.start_time || !row.end_time),
          present: status !== "Vắng",
          status,
          note: row.note || "",
          attendance_id: row.id,
          review: row.review_status === "phu_quyet" ? "phu_quyet" : "dong_y",
          punches: [],
        };
      });
    const all = [...staff, ...workerRows].filter((row) => {
      if (projectId && row.project_id !== projectId && row.project_code !== projectId && row.customer_id !== projectId && row.project_name !== projectId && !(row.project_ids || []).some((id) => id === projectId || sites.get(id)?.customer_id === projectId || sites.get(id)?.code === projectId || ((sites.get(id)?.customer || "").trim() || sites.get(id)?.name) === projectId)) return false;
      if (group && row.group !== group) return false;
      if (query && !foldSearch(`${row.worker_name} ${row.project_name} ${row.project_code}`).includes(query)) return false;
      if (status === "thieu" && !row.missing) return false;
      if (status === "tang_ca" && row.ot_minutes <= 0) return false;
      if (status === "phu_quyet" && row.review === "dong_y") return false;
      if (status === "lech" && !row.punches.some((punch) => "gpsFlag" in punch && (punch.gpsFlag === "lech" || punch.gpsFlag === "nghi_ao" || punch.gpsFlag === "thieu"))) return false;
      return true;
    });
    const summary = monthSummary(all.filter((row) => !("leaveOnly" in row && row.leaveOnly)).map((row) => ({
      workerId: row.worker_id || "",
      workDate: row.work_date || "",
      group: row.group,
      present: row.present && reviewCounts(row.review === "mot_phan" ? "dong_y" : row.review),
      missing: row.missing,
      otMinutes: row.ot_minutes,
      review: row.review === "phu_quyet" ? "phu_quyet" : "dong_y",
    })));
    const staffPeople = ((workers.data || []) as { id: string; full_name: string; kind?: string | null; profile_id: string | null }[])
      .filter((row) => row.profile_id || row.kind !== "nhan_cong")
      .map((row) => ({ id: row.id, name: row.full_name, khoi: resolveKhoi({ khoi: khoiOf.get(row.id), kind: row.kind, profileId: row.profile_id }) }));
    const staffDayRows = staff.filter((row) => !row.leaveOnly && reviewCounts(row.review === "mot_phan" ? "dong_y" : row.review)).map((row) => ({
      workerId: row.worker_id || "",
      date: row.work_date || "",
      status: row.status || "Vắng",
      sunday: weekdayOf(row.work_date || "") === 0,
      saturday: weekdayOf(row.work_date || "") === 6,
      missing: row.missing,
    }));
    let claimRows = (claimPack.error ? [] : claimPack.data || []) as { id: string; worker_id: string; work_date: string; kind: string; project_id: string | null; note: string; time_from: string | null; time_to: string | null; hours: number; status: string; review_note: string | null; photo_1?: string | null; photo_2?: string | null }[];
    if (!closed.data && !claimPack.error) {
      const drafts = legacyOtClaims(punchRows.map((row) => ({
        workerId: row.worker_id,
        date: String(row.work_date).slice(0, 10),
        kind: row.kind,
        at: String(row.clock_hm).slice(0, 5),
        projectId: row.project_id,
      })));
      const have = new Set(claimRows.filter((row) => row.kind === "lam_them").map((row) => `${row.worker_id}|${String(row.work_date).slice(0, 10)}`));
      const fresh = drafts.filter((row) => !have.has(`${row.workerId}|${row.date}`));
      if (fresh.length) {
        const inserted = await gate.supabase.from("staff_claims").insert(fresh.map((row) => ({
          worker_id: row.workerId,
          work_date: row.date,
          kind: "lam_them",
          project_id: row.projectId || null,
          note: row.note,
          time_from: row.timeFrom,
          time_to: row.timeTo,
          hours: row.hours,
          status: "cho",
        }))).select("id, worker_id, work_date, kind, project_id, note, time_from, time_to, hours, status, review_note");
        if (!inserted.error) claimRows = [...claimRows, ...((inserted.data || []) as typeof claimRows)];
        else if (/duplicate key|unique/i.test(inserted.error.message)) {
          const again = await readPages((start, end) => gate.supabase.from("staff_claims").select("id, worker_id, work_date, kind, project_id, note, time_from, time_to, hours, status, review_note, photo_1, photo_2").gte("work_date", from).lte("work_date", to).range(start, end));
          if (!again.error) claimRows = (again.data || []) as typeof claimRows;
        }
      }
    }
    const staffSummary = staffMonthSummary({
      people: staffPeople,
      days: staffDayRows,
      claims: claimRows.map((row) => ({ workerId: row.worker_id, kind: row.kind, status: row.status, hours: Number(row.hours) || 0 })),
      rests: ((rests.error ? [] : rests.data || []) as { worker_id: string; sunday_date: string }[]).map((row) => ({ workerId: row.worker_id, sundayDate: String(row.sunday_date).slice(0, 10) })),
      holidays: ((holidays.error ? [] : holidays.data || []) as { holiday_on: string }[]).map((row) => String(row.holiday_on).slice(0, 10)),
      standardDays: setup.standardDays,
    });
    return NextResponse.json({
      period,
      closed: Boolean(closed.data),
      canVeto: canReview,
      canEdit: canReview,
      seeGps,
      summary,
      ...(seeGps ? {
        gpsFails: ((gpsFails.error ? [] : gpsFails.data || []) as { id: string; worker_id: string; project_id: string | null; work_date: string; kind: string; clock_hm: string; reason: string; device: string }[]).map((row) => {
          const site = sites.get(row.project_id || "");
          const date = String(row.work_date).slice(0, 10);
          const later = (staffDays.get(`${row.worker_id}|${date}`) || []).find((punch) => punch.kind === row.kind);
          return {
            id: row.id,
            worker_name: names.get(row.worker_id)?.full_name || "",
            work_date: date,
            kind: row.kind,
            at: String(row.clock_hm).slice(0, 5),
            place: (site?.customer || "").trim() || site?.name || "",
            reason: gpsFailLabel(row.reason),
            device: row.device === "dien_thoai" ? "Điện thoại" : row.device === "may_tinh" ? "Máy tính" : "",
            later: later ? String(later.clock_hm).slice(0, 5) : "",
          };
        }),
      } : {}),
      staffSummary: staffSummary.map((row) => ({ ...row, paidLeave: leaveOf.get(row.id)?.paid || 0, unpaidLeave: leaveOf.get(row.id)?.unpaid || 0 })),
      claims: claimRows,
      rows: all,
      projects: customers,
      sql: claimPack.error && /staff_claims|schema cache|does not exist/i.test(claimPack.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại."
        : gpsFails.error && /staff_gps_fails|schema cache|does not exist/i.test(gpsFails.error.message) ? "Chưa lưu được lý do lỗi vị trí. Dán file 20261229121000_run_gps_fail.sql trên Supabase rồi tải lại." : "",
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được tổng kết tháng.", 400);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.kind === "close") return closeMonth(body);
  if (body?.kind === "edit" || body?.kind === "credit") return editDay(body);
  if (body?.kind === "rest") return markRest(body);
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const access = await loadAccess(gate.supabase, gate.user.id);
  if (access.role !== "superadmin" && !access.duties.includes("nhan_su") && !access.duties.includes("duyet_cong")) return jsonError("Chỉ người duyệt công mới phủ quyết.", 403);
  const review = body?.review === "phu_quyet" ? "phu_quyet" : "dong_y";
  const period = String(body?.period || "").slice(0, 7);
  if (!PERIOD.test(period)) return jsonError("Chọn tháng.", 400);
  try {
    const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
    if (closed.data) return jsonError("Tháng này đã chốt. Không phủ quyết thêm.", 400);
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

async function resyncStaffDay(supabase: Db, workerId: string, _projectId: string, workDate: string) {
  const listed = await supabase.from("staff_punches").select("kind, clock_hm, review_status").eq("worker_id", workerId).eq("work_date", workDate);
  if (listed.error) throw new Error(listed.error.message);
  const locked = await supabase.from("attendance").select("id, admin_edit").eq("worker_id", workerId).eq("work_date", workDate).eq("shift_kind", "ca").limit(5);
  if (((locked.data || []) as { admin_edit?: boolean }[]).some((row) => row.admin_edit)) return;
  const khoi = await khoiOfWorker(supabase, workerId);
  const marks = marksFromSetup(await loadPaySetup(supabase));
  const day = staffDayFromPunches(((listed.data || []) as { kind: string; clock_hm: string; review_status: string }[]).map((row) => ({
    kind: row.kind as "vao",
    at: String(row.clock_hm).slice(0, 5),
    review: row.review_status,
  })), { date: workDate, khoi, marks });
  await supabase.from("attendance").update({
    status: day.status,
    start_time: day.start || null,
    end_time: day.end || null,
    review_status: day.start ? "dong_y" : "phu_quyet",
  }).eq("worker_id", workerId).eq("work_date", workDate).eq("shift_kind", "ca");
  await supabase.from("attendance").update({
    start_time: day.otStart || null,
    end_time: day.otEnd || null,
    review_status: day.otStart && day.otEnd ? "dong_y" : "phu_quyet",
  }).eq("worker_id", workerId).eq("work_date", workDate).eq("shift_kind", "tang_ca");
}

async function editDay(body: Record<string, unknown>) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const access = await loadAccess(gate.supabase, gate.user.id);
  if (access.role !== "superadmin" && !access.duties.includes("nhan_su") && !access.duties.includes("duyet_cong")) return jsonError("Chỉ người duyệt công mới sửa công.", 403);
  const period = String(body.period || "").slice(0, 7);
  let id = String(body.attendance_id || "");
  // Đã kiểm quyền sửa công. Kiểm chốt tháng theo đúng ngày của dòng được sửa.
  const dayDb = reviewWriter(gate.supabase);
  try {
    let lockDay = String(body.work_date || "");
    if (id) {
      const target = await dayDb.from("attendance").select("work_date").eq("id", id).maybeSingle();
      if (target.error) return jsonError(target.error.message, 400);
      if (!target.data) return jsonError("Không thấy ngày công cần sửa.", 404);
      lockDay = String((target.data as { work_date: string }).work_date);
    }
    if (/^\d{4}-\d{2}/.test(lockDay)) {
      const locked = await dayDb.from("attendance_closes").select("period").eq("period", lockDay.slice(0, 7)).maybeSingle();
      if (locked.error && !missingSql(locked.error.message)) return jsonError(locked.error.message, 400);
      if (locked.data) return jsonError("Tháng này đã chốt. Không sửa thêm.", 400);
    }
    if (/^\d{4}-\d{2}$/.test(period)) {
      const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
      if (closed.data) return jsonError("Tháng này đã chốt. Không sửa thêm.", 400);
    }
    const status = body.kind === "credit" ? "Có mặt" : ["Có mặt", "Nửa ngày", "Vắng"].includes(String(body.status || "")) ? String(body.status) : "";
    if (!status) return jsonError("Chọn đủ ca, nửa ca hoặc vắng.", 400);
    const start = String(body.start || "").slice(0, 5);
    const end = String(body.end || "").slice(0, 5);
    if (!id) {
      const workerId = String(body.worker_id || "");
      const projectId = String(body.project_id || "");
      const workDate = String(body.work_date || "").slice(0, 10);
      if (!workerId || !projectId || !/^\d{4}-\d{2}-\d{2}$/.test(workDate)) return jsonError("Chọn dòng cần sửa.", 400);
      const found = await dayDb.from("attendance").select("id").eq("worker_id", workerId).eq("project_id", projectId).eq("work_date", workDate).eq("shift_kind", "ca").limit(1);
      id = ((found.data || []) as { id: string }[])[0]?.id || "";
      if (!id) {
        const created = await dayDb.from("attendance").insert({
          worker_id: workerId,
          project_id: projectId,
          work_date: workDate,
          status: "Nửa ngày",
          source: "tu_cham",
          shift_kind: "ca",
          created_by: gate.user.id,
          admin_edit: true,
        }).select("id").single();
        if (created.error) return jsonError(missingSql(created.error.message) ? "Chưa chạy file SQL nửa ca trên Supabase. Dán file 20261224121000_run_clock_credit.sql rồi tải lại." : created.error.message, 400);
        id = (created.data as { id: string }).id;
      }
    }
    const saved = await dayDb.from("attendance").update({
      status,
      start_time: status === "Vắng" ? null : start || null,
      end_time: status === "Vắng" ? null : end || null,
      note: String(body.note || "").trim() || null,
      admin_edit: true,
      review_status: status === "Vắng" ? "phu_quyet" : "dong_y",
    }).eq("id", id).select("id").single();
    if (saved.error) return jsonError(missingSql(saved.error.message) ? "Chưa chạy file SQL nửa ca trên Supabase. Dán file 20261224121000_run_clock_credit.sql rồi tải lại." : saved.error.message, 400);
    return NextResponse.json(saved.data);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không sửa được công.", 400);
  }
}

async function closeMonth(body: Record<string, unknown>) {
  const gate = await requirePeopleDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const period = String(body.period || "");
  if (!PERIOD.test(period)) return jsonError("Chọn tháng.", 400);
  const pending = await gate.supabase.from("staff_claims").select("id").eq("status", "cho").gte("work_date", `${period}-01`).lte("work_date", monthEnd(period));
  if (!pending.error && (pending.data || []).length) return jsonError("Còn yêu cầu chờ duyệt. Không chốt tháng.", 400);
  const [khoiOf, workers] = await Promise.all([
    khoiByWorker(gate.supabase),
    gate.supabase.from("workers").select("id, profile_id, kind"),
  ]);
  if (!workers.error) {
    const missing = ((workers.data || []) as { id: string; profile_id: string | null; kind?: string | null }[])
      .filter((row) => row.profile_id && row.kind !== "nhan_cong" && !isKhoi(khoiOf.get(row.id)));
    if (missing.length) return jsonError("Còn người chưa chọn khối. Không chốt tháng.", 400);
  }
  const saved = await gate.supabase.from("attendance_closes").upsert({
    period,
    closed_by: gate.user.id,
    closed_at: new Date().toISOString(),
  }).select("period").single();
  if (saved.error) return jsonError(missingSql(saved.error.message) ? "Chưa chạy file SQL chấm nhân viên trên Supabase." : saved.error.message, 400);
  return NextResponse.json({ ok: true, period });
}

async function markRest(body: Record<string, unknown>) {
  const gate = await requirePeopleDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const workerId = String(body.worker_id || "");
  const restDate = String(body.rest_date || "").slice(0, 10);
  const sundayDate = String(body.sunday_date || "").slice(0, 10);
  if (!workerId || !/^\d{4}-\d{2}-\d{2}$/.test(restDate) || !/^\d{4}-\d{2}-\d{2}$/.test(sundayDate)) return jsonError("Chọn ngày nghỉ bù và Chủ nhật.", 400);
  const period = sundayDate.slice(0, 7);
  const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
  if (closed.data) return jsonError("Tháng này đã chốt.", 400);
  const saved = await gate.supabase.from("comp_rest").upsert({ worker_id: workerId, rest_date: restDate, sunday_date: sundayDate }, { onConflict: "worker_id,sunday_date" });
  if (saved.error) return jsonError(/comp_rest|schema cache|does not exist/i.test(saved.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại." : saved.error.message, 400);
  return NextResponse.json({ ok: true });
}
