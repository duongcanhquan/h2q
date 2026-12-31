import { metersBetween, metersFromRing } from "../geo/geofence.ts";

export const PUNCH_KINDS = ["vao", "tan", "tang_ca_vao", "tang_ca_ra"] as const;
export type PunchKind = (typeof PUNCH_KINDS)[number];
export type ReviewStatus = "dong_y" | "phu_quyet";
export type GpsFlag = "khop" | "lech" | "thieu" | "nghi_ao" | "yeu";

export type PunchIn = {
  kind: PunchKind;
  at: string;
  review?: string | null;
};

export type ShiftStatus = "Có mặt" | "Nửa ngày" | "Vắng";

export type StaffDay = {
  start: string;
  end: string;
  otStart: string;
  otEnd: string;
  missing: boolean;
  present: boolean;
  status: ShiftStatus;
};

export const HALF_BEFORE = "16:30";
export const NOTE_BEFORE = "17:00";
export const MORNING_END = "11:30";
export const LATE_ABSENT = "17:00";
export const MIN_STAY = 30;

export type ShiftMarks = {
  morningEnd?: string;
  fullLeave?: string;
  lateAbsent?: string;
  minStay?: number;
  officeSaturdayHalf?: boolean;
};

function shiftMarks(marks?: ShiftMarks) {
  return {
    morningEnd: marks?.morningEnd || MORNING_END,
    fullLeave: marks?.fullLeave || HALF_BEFORE,
    lateAbsent: marks?.lateAbsent || LATE_ABSENT,
    minStay: marks?.minStay && marks.minStay > 0 ? marks.minStay : MIN_STAY,
    officeSaturdayHalf: marks?.officeSaturdayHalf !== false,
  };
}

export type MonthRow = {
  workerId: string;
  workDate: string;
  group: "nhan_vien" | "cong_nhan";
  present: boolean;
  missing: boolean;
  otMinutes: number;
  review?: string | null;
};

const GPS_KEYS = ["gpsFlag", "gpsMeters", "gpsAccuracy", "gpsLat", "gpsLng", "gpsLabel"] as const;

export function isPunchKind(value: string): value is PunchKind {
  return (PUNCH_KINDS as readonly string[]).includes(value);
}

export function nextPunch(done: readonly string[]): PunchKind | null {
  if (!done.includes("vao")) return "vao";
  if (!done.includes("tan")) return "tan";
  return null;
}

export function shiftClosed(done: readonly string[]) {
  return done.includes("vao") && done.includes("tan");
}

export function clockAction(done: readonly string[]): "vao" | "tan" | null {
  if (!done.includes("vao")) return "vao";
  if (!done.includes("tan")) return "tan";
  return null;
}

export function otAction(done: readonly string[] = []): "tang_ca_vao" | "tang_ca_ra" | null {
  return done.includes("__never__") ? "tang_ca_vao" : null;
}

export function reviewCounts(status: string | null | undefined) {
  return status !== "phu_quyet";
}

export function weekdayOf(date: string) {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function shiftCredit(input: { start: string; end: string; date?: string; khoi?: string | null; marks?: ShiftMarks }): ShiftStatus {
  if (!input.start) return "Vắng";
  const marks = shiftMarks(input.marks);
  const arrived = clockMinutes(input.start);
  const lateAbsent = clockMinutes(marks.lateAbsent);
  const saturdayOffice = Boolean(input.date && weekdayOf(input.date) === 6 && input.khoi === "van_phong" && marks.officeSaturdayHalf);
  if (saturdayOffice) {
    const morning = clockMinutes(marks.morningEnd);
    if (arrived == null || morning == null || arrived >= morning) return "Vắng";
    if (!input.end) return "Nửa ngày";
    const left = clockMinutes(input.end);
    if (left == null || left <= arrived || left - arrived < marks.minStay) return "Vắng";
    if (left < morning) return "Vắng";
    return "Nửa ngày";
  }
  if (!input.end) {
    if (arrived != null && lateAbsent != null && arrived >= lateAbsent) return "Vắng";
    return "Nửa ngày";
  }
  const left = clockMinutes(input.end);
  if (arrived == null || left == null || left <= arrived || left - arrived < marks.minStay) return "Vắng";
  const morning = clockMinutes(marks.morningEnd);
  const gate = clockMinutes(marks.fullLeave);
  if (morning == null || arrived >= morning) return "Nửa ngày";
  if (gate == null || left < gate) return "Nửa ngày";
  return "Có mặt";
}

export function noteRequired(end: string, marks?: ShiftMarks) {
  const left = clockMinutes(end);
  const gate = clockMinutes(shiftMarks(marks).fullLeave);
  return left != null && gate != null && left < gate;
}

export function noteOffered(end: string, marks?: ShiftMarks) {
  const left = clockMinutes(end);
  const gate = clockMinutes(shiftMarks(marks).lateAbsent);
  return left != null && gate != null && left < gate;
}

export function staffDayFromPunches(punches: PunchIn[], shift?: { date?: string; khoi?: string | null; marks?: ShiftMarks }): StaffDay {
  const kept = punches.filter((punch) => reviewCounts(punch.review));
  const at = (kind: PunchKind) => kept.find((punch) => punch.kind === kind)?.at || "";
  const start = at("vao");
  const end = at("tan");
  const otStart = at("tang_ca_vao");
  const otEnd = at("tang_ca_ra");
  const status = shiftCredit({ start, end, date: shift?.date, khoi: shift?.khoi, marks: shift?.marks });
  return {
    start,
    end,
    otStart,
    otEnd,
    present: status !== "Vắng",
    missing: Boolean(start) !== Boolean(end) || Boolean(otStart) !== Boolean(otEnd),
    status,
  };
}

export function staffOvertimeMinutes(day: StaffDay) {
  if (day.status === "Vắng") return 0;
  if (!day.otStart || !day.otEnd) return 0;
  const start = clockMinutes(day.otStart);
  const end = clockMinutes(day.otEnd);
  if (start == null || end == null || end === start) return 0;
  return (end < start ? end + 1440 : end) - start;
}

export function monthSummary(rows: MonthRow[]) {
  const kept = rows.filter((row) => reviewCounts(row.review));
  const people = new Set(kept.map((row) => row.workerId)).size;
  const days = kept.filter((row) => row.present).length;
  const missing = kept.filter((row) => row.missing).length;
  const otMinutes = kept.reduce((sum, row) => sum + (row.present ? row.otMinutes : 0), 0);
  return {
    people,
    days,
    missing,
    otHours: Math.round((otMinutes / 60) * 10) / 10,
    vetoed: rows.filter((row) => row.review === "phu_quyet").length,
  };
}

export type ClockProject = {
  id: string;
  code: string;
  name: string;
  customer?: string | null;
  customer_id?: string | null;
};

export type ClockCustomer = {
  id: string;
  name: string;
  project_id: string;
  project_code: string;
};

export function clockCustomers(sites: ClockProject[]): ClockCustomer[] {
  const map = new Map<string, ClockCustomer>();
  for (const site of sites) {
    const customerName = (site.customer || "").trim();
    const key = site.customer_id || (customerName ? `name:${customerName.toLocaleLowerCase("vi")}` : "");
    if (!key || map.has(key)) continue;
    map.set(key, {
      id: site.customer_id || key,
      name: customerName || site.name,
      project_id: site.id,
      project_code: site.code,
    });
  }
  const grouped = [...map.values()];
  const leftover = sites
    .filter((site) => {
      const customerName = (site.customer || "").trim();
      return !site.customer_id && !customerName;
    })
    .map((site) => ({ id: site.id, name: site.name, project_id: site.id, project_code: site.code }));
  if (grouped.length) return [...grouped, ...leftover].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return sites
    .map((site) => ({ id: site.id, name: site.name, project_id: site.id, project_code: site.code }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

export function gpsMark(input: {
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  ring: Array<[number, number]> | null;
  point?: { lat: number; lng: number; radius: number } | null;
  previous?: { lat: number; lng: number; at: number } | null;
  at?: number;
}) {
  if (input.lat == null || input.lng == null || Number.isNaN(input.lat) || Number.isNaN(input.lng)) {
    return { flag: "thieu" as GpsFlag, meters: null, label: "Thiếu vị trí" };
  }
  if (input.accuracy == null || input.accuracy <= 0) {
    return { flag: "nghi_ao" as GpsFlag, meters: null, label: "Nghi ảo" };
  }
  if (input.accuracy > 2000) {
    return { flag: "nghi_ao" as GpsFlag, meters: null, label: `Sai số ${Math.round(input.accuracy)} m` };
  }
  if (input.previous && input.at != null) {
    const gap = input.at - input.previous.at;
    const jumped = metersBetween(input.previous.lat, input.previous.lng, input.lat, input.lng);
    if (gap > 0 && gap <= 10 * 60_000 && jumped > 50_000) {
      return { flag: "nghi_ao" as GpsFlag, meters: Math.round(jumped), label: "Nghi ảo" };
    }
  }
  const point = input.point && Number.isFinite(input.point.lat) && Number.isFinite(input.point.lng) ? input.point : null;
  const meters = point
    ? Math.round(metersBetween(input.lat, input.lng, point.lat, point.lng))
    : input.ring && input.ring.length >= 3
      ? metersFromRing(input.lat, input.lng, input.ring)
      : null;
  const weak = input.accuracy > 200;
  if (meters == null) {
    return {
      flag: weak ? "yeu" as GpsFlag : "khop" as GpsFlag,
      meters: null,
      label: "Chưa cài vị trí nhà máy",
    };
  }
  const gate = point ? Math.max(50, point.radius || 300) : 0;
  if (meters > gate) return { flag: "lech" as GpsFlag, meters, label: `Lệch ${meters} m` };
  return { flag: "khop" as GpsFlag, meters: point ? meters : 0, label: `Lệch ${point ? meters : 0} m` };
}

export function gpsCheckText(input: {
  label: string;
  factory?: { lat: number; lng: number } | null;
  punch?: { lat: number; lng: number } | null;
}) {
  return input.label;
}

export function workerBoardStamp(row: { source?: string | null; shift_kind?: string | null }) {
  return row.source !== "tu_cham" && row.shift_kind !== "tang_ca";
}

export function hideGps<T extends Record<string, unknown>>(row: T, seeGps: boolean) {
  if (seeGps) return row;
  const next = { ...row };
  for (const key of GPS_KEYS) delete next[key];
  return next;
}

export function payDaysFromAttendance(rows: {
  work_date: string;
  status: string;
  start_time: string | null;
  end_time: string | null;
  review_status?: string | null;
  shift_kind?: string | null;
  source?: string | null;
  admin_edit?: boolean | null;
}[], shift?: { khoi?: string | null; marks?: ShiftMarks }) {
  const byDate = new Map<string, { date: string; status: string; overtimeMinutes: number }>();
  for (const row of rows) {
    if (!reviewCounts(row.review_status)) continue;
    const date = String(row.work_date).slice(0, 10);
    const current = byDate.get(date) || { date, status: "Vắng", overtimeMinutes: 0 };
    if (row.shift_kind === "tang_ca") {
      const span = spanMinutes(row.start_time, row.end_time);
      current.overtimeMinutes = row.source === "tu_cham"
        ? Math.max(current.overtimeMinutes, span)
        : current.overtimeMinutes + span;
      byDate.set(date, current);
      continue;
    }
    const start = row.start_time ? String(row.start_time).slice(0, 5) : "";
    const end = row.end_time ? String(row.end_time).slice(0, 5) : "";
    const next = row.status === "Vắng"
      ? "Vắng"
      : row.admin_edit
        ? row.status
        : shiftCredit({ start, end, date, khoi: shift?.khoi, marks: shift?.marks });
    current.status = higherCredit(current.status, next);
    if (next !== "Vắng" && row.start_time && row.end_time && row.source !== "tu_cham") {
      current.overtimeMinutes += spanOvertime(row.start_time, row.end_time);
    }
    byDate.set(date, current);
  }
  return [...byDate.values()].map((day) => day.status === "Vắng" ? { ...day, overtimeMinutes: 0 } : day);
}

function higherCredit(current: string, next: string) {
  const rank = (status: string) => status === "Có mặt" ? 2 : status === "Nửa ngày" ? 1 : 0;
  return rank(next) > rank(current) ? next : current;
}

function spanMinutes(start: string | null, end: string | null) {
  if (!start || !end) return 0;
  const from = clockMinutes(String(start).slice(0, 5));
  let to = clockMinutes(String(end).slice(0, 5));
  if (from == null || to == null || to === from) return 0;
  if (to < from) to += 1440;
  return to - from;
}

function spanOvertime(start: string, end: string) {
  const worked = spanMinutes(start, end);
  const breakCut = Math.max(0, Math.min(clockMinutes(String(end).slice(0, 5)) || 0, 13 * 60 + 30) - Math.max(clockMinutes(String(start).slice(0, 5)) || 0, 12 * 60));
  return Math.max(0, worked - breakCut - 480);
}

export function clockNowHoChiMinh(now = new Date()) {
  return now.toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false });
}

export function clockGivenName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] || "";
}

export function clockCheer(kind: string, fullName: string, clock: string) {
  const name = clockGivenName(fullName);
  const call = name || "";
  const hour = clockMinutes(clock);
  if (kind === "vao") {
    if (hour != null && hour < 12 * 60) {
      return call
        ? `Chào buổi sáng, ${call}. Chúc ${call} một ngày làm việc thuận lợi.`
        : "Chào buổi sáng. Chúc một ngày làm việc thuận lợi.";
    }
    return call ? `Chào ${call}. Xác nhận vào ca để bắt đầu buổi làm.` : "Xác nhận vào ca để bắt đầu buổi làm.";
  }
  if (kind === "tan") {
    if (noteRequired(clock)) {
      return call
        ? `Cảm ơn ${call}. Hôm nay về sớm, xác nhận tan ca và ghi chú giúp mình.`
        : "Hôm nay về sớm, xác nhận tan ca và ghi chú giúp mình.";
    }
    return call ? `Cảm ơn ${call} một ngày cố gắng. Xác nhận tan ca nhé.` : "Cảm ơn một ngày cố gắng. Xác nhận tan ca nhé.";
  }
  if (kind === "tang_ca_vao") return call ? `${call} xác nhận bắt đầu tăng ca nhé.` : "Xác nhận bắt đầu tăng ca nhé.";
  return call ? `Cảm ơn ${call}. Xác nhận kết thúc tăng ca.` : "Xác nhận kết thúc tăng ca.";
}

function clockMinutes(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value.slice(0, 5));
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
