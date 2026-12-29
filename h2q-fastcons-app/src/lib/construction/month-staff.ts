import { isFixedPay, isKhoi } from "./khoi.ts";

export function monthEnd(period: string) {
  const [year, mon] = period.split("-").map(Number);
  return new Date(Date.UTC(year, mon, 0)).toISOString().slice(0, 10);
}

function nextDay(date: string) {
  const [year, mon, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, day + 1)).toISOString().slice(0, 10);
}

export function fillMonthDays<T extends { work_date: string }>(period: string, today: string, rows: T[]) {
  if (!/^\d{4}-\d{2}$/.test(period) || today < `${period}-01`) return [];
  const end = monthEnd(period);
  const last = today.slice(0, 7) === period ? today : end;
  const have = new Map(rows.map((row) => [String(row.work_date).slice(0, 10), row]));
  const out: Array<T | { work_date: string; start: string; end: string; status: string; note: string; missing: boolean; project_id: string }> = [];
  for (let day = `${period}-01`; day <= last; day = nextDay(day)) {
    out.push(have.get(day) || { work_date: day, start: "", end: "", status: "Chưa chấm", note: "", missing: true, project_id: "" });
  }
  return out.reverse();
}

export function staffDaysOf<T extends { group: string; worker_id: string; work_date: string }>(rows: T[], workerId: string) {
  if (!workerId) return [];
  return rows
    .filter((row) => row.group === "nhan_vien" && row.worker_id === workerId)
    .sort((left, right) => String(right.work_date).localeCompare(String(left.work_date)));
}

export function editedOnlyStamps<T extends { source?: string | null; admin_edit?: boolean | null; shift_kind?: string | null }>(
  stamps: T[],
  keyOf: (row: T) => string,
  punched: Iterable<string>,
) {
  const seen = new Set(punched);
  const out: T[] = [];
  for (const row of stamps) {
    if (row.source !== "tu_cham" || !row.admin_edit || row.shift_kind === "tang_ca") continue;
    const key = keyOf(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

export function claimStampOf<T extends { source?: string | null; admin_edit?: boolean | null }>(rows: T[]): T | null {
  return rows.find((row) => row.source === "tu_cham" && row.admin_edit)
    || rows.find((row) => row.source === "tu_cham")
    || rows[0]
    || null;
}

export function approvedOtHours(claims: { status: string; hours: number }[]) {
  return claims.filter((row) => row.status === "nhan").reduce((sum, row) => sum + (Number(row.hours) || 0), 0);
}

export function sundayKind(input: { worked: boolean; restMarked: boolean; overStandard: boolean }) {
  if (!input.worked) return "nghi";
  if (input.restMarked) return "thuong";
  if (input.overStandard) return "them";
  return "thuong";
}

export function creditUnits(status: string) {
  if (status === "Có mặt") return 1;
  if (status === "Nửa ngày") return 0.5;
  return 0;
}

export function paidLeaveOf(saved: number | null | undefined, fallback: number) {
  if (saved == null || Number.isNaN(Number(saved))) return fallback;
  return Number(saved);
}

export function extraDayUnits(
  days: { date: string; status: string; sunday: boolean }[],
  input: { holidays: Set<string> | string[]; restSundays: Set<string> | string[]; workDays: number; standard: number },
) {
  const holidaySet = input.holidays instanceof Set ? input.holidays : new Set(input.holidays);
  const restSundays = input.restSundays instanceof Set ? input.restSundays : new Set(input.restSundays);
  let extraWeekend = 0;
  let extraHoliday = 0;
  for (const row of days) {
    const units = creditUnits(row.status);
    if (!units) continue;
    if (holidaySet.has(row.date)) {
      extraHoliday += units;
      continue;
    }
    if (row.sunday && sundayKind({
      worked: true,
      restMarked: restSundays.has(row.date),
      overStandard: input.workDays > input.standard,
    }) === "them") extraWeekend += units;
  }
  return { extraWeekend, extraHoliday };
}

export function staffMonthSummary(input: {
  people: { id: string; name: string; khoi: string }[];
  days: { workerId: string; date: string; status: string; sunday: boolean; saturday: boolean; missing?: boolean }[];
  claims: { workerId: string; kind?: string; status: string; hours: number }[];
  rests?: { workerId: string; sundayDate: string }[];
  holidays?: string[];
  standardDays?: number;
}) {
  const standard = input.standardDays && input.standardDays > 0 ? input.standardDays : 26;
  return input.people.map((person) => {
    const days = input.days.filter((row) => row.workerId === person.id);
    const workDays = days.reduce((sum, row) => sum + creditUnits(row.status), 0);
    const halfDays = days.filter((row) => row.status === "Nửa ngày").length;
    const saturday = days.filter((row) => row.saturday && row.status !== "Vắng").length;
    const sunday = days.filter((row) => row.sunday && row.status !== "Vắng").length;
    const extraClaims = input.claims.filter((row) => row.workerId === person.id && (row.kind ?? "lam_them") === "lam_them");
    const pendingHours = extraClaims.filter((row) => row.status === "cho").reduce((sum, row) => sum + row.hours, 0);
    const otHours = approvedOtHours(extraClaims);
    const restSundays = new Set((input.rests || []).filter((row) => row.workerId === person.id).map((row) => row.sundayDate));
    const extra = extraDayUnits(days, { holidays: input.holidays || [], restSundays, workDays, standard });
    const extraNormal = Math.max(0, workDays - standard - extra.extraWeekend - extra.extraHoliday);
    return {
      id: person.id,
      name: person.name,
      khoi: person.khoi,
      workDays,
      halfDays,
      saturday,
      sunday,
      restDays: restSundays.size,
      otHours,
      extraDays: extraNormal + extra.extraWeekend + extra.extraHoliday,
      pendingHours,
      missing: days.filter((row) => row.status !== "Vắng" && row.status !== "Có mặt" && row.status !== "Nửa ngày").length,
      missingDays: isFixedPay(person.khoi) ? 0 : days.filter((row) => row.missing).length,
      missingKhoi: !isKhoi(person.khoi),
    };
  });
}

export function nightMinutes(from: string, to: string) {
  const span = clockSpan(from, to);
  if (!span) return 0;
  let night = 0;
  for (let minute = span.start; minute < span.end; minute += 1) {
    const hour = Math.floor((minute % 1440) / 60);
    if (hour >= 22 || hour < 6) night += 1;
  }
  return night;
}

function clock(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function clockSpan(from: string, to: string) {
  const start = clock(from);
  let end = clock(to);
  if (start == null || end == null || end === start) return null;
  if (end < start) end += 1440;
  return { start, end };
}

export function claimHours(from: string, to: string) {
  const span = clockSpan(from, to);
  if (!span) return 0;
  return Math.round((span.end - span.start) / 60 * 10) / 10;
}

export function splitPayDays(input: { workDays: number; extraWeekend: number; extraHoliday: number; standardDays: number }) {
  const extraDaysNormal = Math.max(0, input.workDays - input.standardDays - input.extraWeekend - input.extraHoliday);
  const workDays = Math.max(0, input.workDays - input.extraWeekend - input.extraHoliday - extraDaysNormal);
  return {
    workDays,
    extraDaysNormal,
    extraDaysWeekend: input.extraWeekend,
    extraDaysHoliday: input.extraHoliday,
  };
}

export function legacyOtClaims(punches: { workerId: string; date: string; kind: string; at: string; projectId?: string }[]) {
  const groups = new Map<string, { workerId: string; date: string; projectId: string; from: string; to: string }>();
  for (const row of punches) {
    const date = String(row.date).slice(0, 10);
    const key = `${row.workerId}|${date}`;
    const current = groups.get(key) || { workerId: row.workerId, date, projectId: row.projectId || "", from: "", to: "" };
    if (row.kind === "tang_ca_vao") current.from = String(row.at).slice(0, 5);
    if (row.kind === "tang_ca_ra") current.to = String(row.at).slice(0, 5);
    if (row.projectId) current.projectId = row.projectId;
    groups.set(key, current);
  }
  return [...groups.values()].filter((row) => row.from && row.to).map((row) => ({
    workerId: row.workerId,
    date: row.date,
    projectId: row.projectId,
    timeFrom: row.from,
    timeTo: row.to,
    hours: claimHours(row.from, row.to),
    note: "Tăng ca cũ",
    kind: "lam_them" as const,
    status: "cho" as const,
  }));
}
