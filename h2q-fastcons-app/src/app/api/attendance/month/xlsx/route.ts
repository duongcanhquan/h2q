import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { jsonError, readPages } from "@/lib/data/field";
import { requirePeopleDesk } from "@/lib/data/people";
import { creditUnits, monthEnd, staffMonthSummary } from "@/lib/construction/month-staff";
import { leaveSplit, type LeaveRow } from "@/lib/construction/leave";
import { staffDayFromPunches } from "@/lib/construction/staff-clock";
import { loadPaySetup } from "@/lib/data/pay";
import { marksFromSetup } from "@/lib/construction/pay-setup";
import { khoiLabel, resolveKhoi } from "@/lib/construction/khoi";

export const runtime = "nodejs";

const PERIOD = /^\d{4}-\d{2}$/;

export async function GET(request: Request) {
  const gate = await requirePeopleDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const period = new URL(request.url).searchParams.get("period") || "";
  if (!PERIOD.test(period)) return jsonError("Chọn tháng.", 400);
  const from = `${period}-01`;
  const to = monthEnd(period);
  const [workers, terms, punches, claims, rests, holidays, stamps, leaves] = await Promise.all([
    readPages((start, end) => gate.supabase.from("workers").select("id, full_name, kind, profile_id").range(start, end)),
    readPages((start, end) => gate.supabase.from("pay_terms").select("worker_id, khoi").range(start, end)),
    readPages((start, end) => gate.supabase.from("staff_punches").select("worker_id, work_date, kind, clock_hm, review_status").gte("work_date", from).lte("work_date", to).range(start, end)),
    readPages((start, end) => gate.supabase.from("staff_claims").select("worker_id, work_date, kind, note, hours, status, time_from, time_to, project_id").gte("work_date", from).lte("work_date", to).range(start, end)),
    readPages((start, end) => gate.supabase.from("comp_rest").select("worker_id, sunday_date").gte("sunday_date", from).lte("sunday_date", to).range(start, end)),
    gate.supabase.from("pay_holidays").select("holiday_on").gte("holiday_on", from).lte("holiday_on", to),
    readPages((start, end) => gate.supabase.from("attendance").select("worker_id, work_date, status, start_time, end_time, admin_edit, source, shift_kind").gte("work_date", from).lte("work_date", to).range(start, end)),
    readPages((start, end) => gate.supabase.from("leave_requests").select("id, worker_id, date_from, date_to, part, reason, note, status").eq("status", "nhan").lte("date_from", to).gte("date_to", from).range(start, end)),
  ]);
  if (punches.error) return jsonError(punches.error.message, 400);
  const setup = await loadPaySetup(gate.supabase);
  const marks = marksFromSetup(setup);
  const khoiOf = new Map(((terms.data || []) as { worker_id: string; khoi?: string | null }[]).map((row) => [row.worker_id, row.khoi || ""]));
  const people = ((workers.data || []) as { id: string; full_name: string; kind?: string | null; profile_id: string | null }[])
    .filter((row) => row.kind !== "nhan_cong" || row.profile_id)
    .map((row) => ({ id: row.id, name: row.full_name, khoi: resolveKhoi({ khoi: khoiOf.get(row.id), kind: row.kind, profileId: row.profile_id }) }));
  const grouped = new Map<string, { kind: string; at: string; review: string }[]>();
  for (const row of (punches.data || []) as { worker_id: string; work_date: string; kind: string; clock_hm: string; review_status: string }[]) {
    const key = `${row.worker_id}|${String(row.work_date).slice(0, 10)}`;
    grouped.set(key, [...(grouped.get(key) || []), { kind: row.kind, at: String(row.clock_hm).slice(0, 5), review: row.review_status }]);
  }
  const stampRows = (stamps.error ? [] : stamps.data || []) as { worker_id: string; work_date: string; status: string; start_time: string | null; end_time: string | null; admin_edit?: boolean | null; source?: string | null; shift_kind?: string | null }[];
  for (const stamp of stampRows) {
    if (!stamp.admin_edit || stamp.shift_kind === "tang_ca") continue;
    const key = `${stamp.worker_id}|${String(stamp.work_date).slice(0, 10)}`;
    if (!grouped.has(key)) grouped.set(key, []);
  }
  const days = [...grouped.entries()].map(([key, rows]) => {
    const [workerId, date] = key.split("|");
    const day = staffDayFromPunches(rows.map((row) => ({ kind: row.kind as "vao", at: row.at, review: row.review })), { date, khoi: khoiOf.get(workerId), marks });
    const stamp = stampRows.find((row) => row.worker_id === workerId && String(row.work_date).slice(0, 10) === date && row.admin_edit && row.shift_kind !== "tang_ca");
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    return {
      workerId,
      date,
      status: stamp?.admin_edit ? stamp.status : day.status,
      sunday: weekday === 0,
      saturday: weekday === 6,
      start: stamp?.admin_edit ? String(stamp.start_time || "").slice(0, 5) : day.start,
      end: stamp?.admin_edit ? String(stamp.end_time || "").slice(0, 5) : day.end,
    };
  });
  const claimRows = (claims.error ? [] : claims.data || []) as { worker_id: string; work_date: string; kind: string; note: string; hours: number; status: string; time_from: string | null; time_to: string | null; project_id: string | null }[];
  const holidayList = ((holidays.error ? [] : holidays.data || []) as { holiday_on: string }[]).map((row) => String(row.holiday_on).slice(0, 10));
  const leaveRows = ((leaves.error ? [] : leaves.data || []) as LeaveRow[]).map((row) => ({ ...row, date_from: String(row.date_from).slice(0, 10), date_to: String(row.date_to).slice(0, 10) }));
  const workedOn = new Map(days.map((row) => [`${row.workerId}|${row.date}`, creditUnits(row.status || "")]));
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
  const leaveText = (workerId: string, date: string) => {
    const hit = leaveOf.get(workerId)?.byDate.get(date);
    if (!hit) return "";
    return hit.clash ? `${hit.note} · Nghỉ mà có chấm` : hit.note;
  };
  const summary = staffMonthSummary({
    people,
    days,
    claims: claimRows.map((row) => ({ workerId: row.worker_id, status: row.status, hours: Number(row.hours) || 0 })),
    rests: ((rests.error ? [] : rests.data || []) as { worker_id: string; sunday_date: string }[]).map((row) => ({ workerId: row.worker_id, sundayDate: String(row.sunday_date).slice(0, 10) })),
    holidays: holidayList,
    standardDays: setup.standardDays,
  });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(summary.map((row) => ({
    "Họ tên": row.name,
    Khối: khoiLabel(row.khoi),
    Công: row.workDays,
    "Nửa công": row.halfDays,
    "Sáng thứ 7": row.saturday,
    "Chủ nhật": row.sunday,
    "Nghỉ bù": row.restDays,
    "Nghỉ có lương": leaveOf.get(row.id)?.paid || 0,
    "Nghỉ không lương": leaveOf.get(row.id)?.unpaid || 0,
    "Làm thêm đã duyệt": row.otHours,
    "Ngày làm thêm": row.extraDays,
    "Chờ duyệt": row.pendingHours,
    "Thiếu chấm": row.missingDays,
    "Thiếu khối": row.missingKhoi ? "Có" : "",
  }))), "Tong hop");
  const names = new Map(people.map((row) => [row.id, row.name]));
  const weekday = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const peopleIds = new Set(people.map((row) => row.id));
  const leaveOnly = [...leaveOf.entries()].flatMap(([workerId, split]) => peopleIds.has(workerId)
    ? [...split.byDate.keys()].filter((date) => !grouped.has(`${workerId}|${date}`)).map((date) => ({ workerId, date, status: "Nghỉ", start: "", end: "" }))
    : []);
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([...days, ...leaveOnly].map((row) => {
    const dayClaims = claimRows.filter((claim) => claim.worker_id === row.workerId && String(claim.work_date).slice(0, 10) === row.date);
    const ot = dayClaims.filter((claim) => claim.kind === "lam_them" && claim.status === "nhan");
    const fix = dayClaims.filter((claim) => claim.kind === "sua_ngay");
    return {
      "Họ tên": names.get(row.workerId) || "",
      Ngày: row.date,
      Thứ: weekday[new Date(`${row.date}T12:00:00Z`).getUTCDay()],
      Vào: row.start,
      Ra: row.end,
      Công: row.status,
      Nghỉ: leaveText(row.workerId, row.date),
      "Làm thêm": ot.map((claim) => `${claim.hours} giờ`).join("; "),
      "Dự án": ot.map((claim) => claim.project_id || "").filter(Boolean).join("; "),
      "Nội dung làm thêm": ot.map((claim) => claim.note).join("; "),
      "Yêu cầu sửa": fix.map((claim) => claim.note).join("; "),
      "Trạng thái duyệt": [...ot, ...fix].map((claim) => claim.status === "nhan" ? "Đã nhận" : claim.status === "khong" ? "Không nhận" : "Chờ duyệt").join("; "),
    };
  })), "Chi tiet");
  const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="cham-cong-nhan-vien-${period}.xlsx"`,
    },
  });
}
