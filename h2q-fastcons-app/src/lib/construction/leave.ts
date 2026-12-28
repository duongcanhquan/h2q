export type LeaveReason = "phep_nam" | "hieu_hy" | "om" | "khong_luong" | "nghi_bu";
export type LeavePart = "ca_ngay" | "sang" | "chieu";
export type LeaveRow = {
  id: string;
  worker_id: string;
  date_from: string;
  date_to: string;
  part: string;
  reason: string;
  note: string;
  status: string;
  sunday_date?: string | null;
  review_note?: string | null;
};
type Span = Pick<LeaveRow, "date_from" | "date_to" | "part">;
type DayOpts = { khoi?: string | null; holidays?: Iterable<string>; saturdayHalf?: boolean };
export type LeaveDay = { rows: LeaveRow[]; units: number; note: string; clash: boolean };
const PART_ORDER: Record<string, number> = { sang: 0, chieu: 1, ca_ngay: 2 };

export const LEAVE_REASONS: { id: LeaveReason; label: string; paid: boolean }[] = [
  { id: "phep_nam", label: "Phép năm", paid: true },
  { id: "hieu_hy", label: "Hiếu hỷ", paid: true },
  { id: "om", label: "Nghỉ ốm", paid: false },
  { id: "khong_luong", label: "Nghỉ không lương", paid: false },
  { id: "nghi_bu", label: "Nghỉ bù", paid: false },
];

export const LEAVE_PARTS: { id: LeavePart; label: string }[] = [
  { id: "ca_ngay", label: "Cả ngày" },
  { id: "sang", label: "Buổi sáng" },
  { id: "chieu", label: "Buổi chiều" },
];

export const LEAVE_STATUS: Record<string, string> = {
  cho: "Chờ duyệt",
  nhan: "Đã nhận",
  khong: "Không nhận",
  huy: "Đã hủy",
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SPAN = 62;

export function isLeaveReason(value: string): value is LeaveReason {
  return LEAVE_REASONS.some((item) => item.id === value);
}

export function isLeavePart(value: string): value is LeavePart {
  return LEAVE_PARTS.some((item) => item.id === value);
}

export function leaveReasonLabel(reason: string) {
  return LEAVE_REASONS.find((item) => item.id === reason)?.label || reason;
}

export function leavePartLabel(part: string) {
  if (part === "sang") return "buổi sáng";
  if (part === "chieu") return "buổi chiều";
  return "cả ngày";
}

export function leaveNote(reason: string, part: string) {
  const label = leaveReasonLabel(reason);
  return `${label.startsWith("Nghỉ") ? label : `Nghỉ ${label.toLocaleLowerCase("vi")}`} · ${leavePartLabel(part)}`;
}

export function leavePaid(reason: string) {
  return LEAVE_REASONS.some((item) => item.id === reason && item.paid);
}

function weekday(date: string) {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function addDays(date: string, days: number) {
  const [year, mon, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, day + days)).toISOString().slice(0, 10);
}

function spanDays(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;
}

export function leaveDayUnits(date: string, part: string, opts: DayOpts) {
  const holidays = opts.holidays instanceof Set ? opts.holidays : new Set(opts.holidays || []);
  const day = weekday(date);
  if (day === 0 || holidays.has(date)) return 0;
  if (day === 6 && opts.khoi === "van_phong" && opts.saturdayHalf !== false) return part === "chieu" ? 0 : 0.5;
  return part === "sang" || part === "chieu" ? 0.5 : 1;
}

export function leaveDays(row: Span, opts: DayOpts) {
  if (!DAY.test(row.date_from) || !DAY.test(row.date_to) || row.date_to < row.date_from) return [];
  const holidays = opts.holidays instanceof Set ? opts.holidays : new Set(opts.holidays || []);
  const out: { date: string; units: number }[] = [];
  for (let date = row.date_from; date <= row.date_to; date = addDays(date, 1)) {
    const units = leaveDayUnits(date, row.part, { khoi: opts.khoi, holidays, saturdayHalf: opts.saturdayHalf });
    if (units > 0) out.push({ date, units });
  }
  return out;
}

export function leaveTotal(row: Span, opts: DayOpts) {
  return leaveDays(row, opts).reduce((sum, day) => sum + day.units, 0);
}

export function leaveOverlaps(a: Span, b: Span) {
  if (a.date_from > b.date_to || b.date_from > a.date_to) return false;
  const sameDay = a.date_from === a.date_to && b.date_from === b.date_to && a.date_from === b.date_from;
  if (sameDay && a.part !== "ca_ngay" && b.part !== "ca_ngay" && a.part !== b.part) return false;
  return true;
}

export function checkLeaveInput(input: { date_from: string; date_to: string; part: string; reason: string }) {
  if (!DAY.test(input.date_from) || !DAY.test(input.date_to)) return "Chọn từ ngày và đến ngày.";
  if (input.date_to < input.date_from) return "Đến ngày phải từ ngày bắt đầu trở đi.";
  if (spanDays(input.date_from, input.date_to) > MAX_SPAN) return `Một đơn nghỉ tối đa ${MAX_SPAN} ngày.`;
  if (!isLeaveReason(input.reason)) return "Chọn lý do nghỉ.";
  if (!isLeavePart(input.part)) return "Chọn cả ngày, buổi sáng hoặc buổi chiều.";
  if (input.part !== "ca_ngay" && input.date_from !== input.date_to) return "Nghỉ nửa ngày chỉ chọn một ngày.";
  if (input.reason === "nghi_bu" && input.date_from !== input.date_to) return "Nghỉ bù gửi từng ngày, mỗi ngày gắn một Chủ nhật đã làm.";
  return "";
}

export function leaveMonths(row: Pick<LeaveRow, "date_from" | "date_to">) {
  const out: string[] = [];
  for (let month = row.date_from.slice(0, 7); month <= row.date_to.slice(0, 7); month = addDays(`${month}-28`, 7).slice(0, 7)) {
    out.push(month);
  }
  return out;
}

export function leaveCounted(units: number, worked: number, cap = 1) {
  return Math.max(0, Math.min(units, cap - worked));
}

export function leaveClash(units: number, worked: number, cap = 1) {
  return worked > 0 && worked + units > cap;
}

export function leaveSplit(
  rows: LeaveRow[],
  opts: DayOpts & { from: string; to: string; workedOf?: (date: string) => number },
) {
  const dayOpts = { khoi: opts.khoi, holidays: new Set(opts.holidays || []), saturdayHalf: opts.saturdayHalf };
  const byDate = new Map<string, LeaveDay>();
  const used = new Map<string, number>();
  let paid = 0;
  let unpaid = 0;
  for (const row of rows) {
    if (row.status !== "nhan") continue;
    for (const day of leaveDays(row, dayOpts)) {
      if (day.date < opts.from || day.date > opts.to) continue;
      const cap = leaveDayUnits(day.date, "ca_ngay", dayOpts);
      const worked = opts.workedOf ? opts.workedOf(day.date) : 0;
      const hit = byDate.get(day.date) || { rows: [], units: 0, note: "", clash: false };
      hit.rows = [...hit.rows, row].sort((a, b) => (PART_ORDER[a.part] ?? 2) - (PART_ORDER[b.part] ?? 2));
      hit.units += day.units;
      hit.note = hit.rows.map((item) => leaveNote(item.reason, item.part)).join("; ");
      hit.clash = leaveClash(hit.units, worked, cap);
      byDate.set(day.date, hit);
      if (row.reason === "nghi_bu") continue;
      const taken = used.get(day.date) || 0;
      const counted = leaveCounted(day.units, worked + taken, cap);
      used.set(day.date, taken + counted);
      if (leavePaid(row.reason)) paid += counted;
      else unpaid += counted;
    }
  }
  return { paid, unpaid, byDate };
}

export function weekRange(today: string, which: "hom_nay" | "tuan_nay" | "tuan_sau") {
  if (which === "hom_nay") return { from: today, to: today };
  const back = (weekday(today) + 6) % 7;
  const monday = addDays(today, -back + (which === "tuan_sau" ? 7 : 0));
  return { from: monday, to: addDays(monday, 6) };
}

export function leaveByDay<T extends LeaveRow>(rows: T[], from: string, to: string) {
  const live = rows.filter((row) => row.status === "cho" || row.status === "nhan");
  const out: { date: string; rows: T[] }[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (weekday(date) === 0) continue;
    const hits = live.filter((row) => row.date_from <= date && row.date_to >= date);
    if (hits.length) out.push({ date, rows: hits });
  }
  return out;
}
