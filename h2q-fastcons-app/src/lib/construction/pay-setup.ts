export type OtPolicy = "NORMAL" | "STATUTORY" | "CUSTOM";
export type OtBase = "P1_ONLY" | "P1_PLUS_P3" | "FULL_GROSS" | "CUSTOM_FIXED";

export type PaySetup = {
  standardDays: number;
  hoursPerDay: number;
  startAt: string;
  morningEnd: string;
  fullLeave: string;
  lateAbsent: string;
  minStay: number;
  otPolicy: OtPolicy;
  otBase: OtBase;
  mealCap: number;
  field1: number;
  field2: number;
  field3: number;
  fieldOnExtra: boolean;
  bhxhWorker: number;
  bhxhCompany: number;
  bhxhFloor: number;
  selfDeduct: number;
  dependentDeduct: number;
  taxBrackets: { upTo: number; rate: number }[];
  probationDays: number;
  officeSaturdayHalf: boolean;
  customDayRate: number;
  customHourRate: number;
  customWeekendDay: number;
  kWd: number;
  kWe: number;
  kHl: number;
  nightRate: number;
};

export function defaultPaySetup(): PaySetup {
  return {
    standardDays: 26,
    hoursPerDay: 8,
    startAt: "07:30",
    morningEnd: "11:30",
    fullLeave: "16:30",
    lateAbsent: "17:00",
    minStay: 30,
    otPolicy: "STATUTORY",
    otBase: "P1_ONLY",
    mealCap: 1_200_000,
    field1: 150_000,
    field2: 200_000,
    field3: 300_000,
    fieldOnExtra: true,
    bhxhWorker: 0.105,
    bhxhCompany: 0.215,
    bhxhFloor: 5_310_000,
    selfDeduct: 15_500_000,
    dependentDeduct: 6_200_000,
    taxBrackets: [
      { upTo: 10_000_000, rate: 0.05 },
      { upTo: 30_000_000, rate: 0.1 },
      { upTo: 60_000_000, rate: 0.2 },
      { upTo: 100_000_000, rate: 0.3 },
      { upTo: Number.POSITIVE_INFINITY, rate: 0.35 },
    ],
    probationDays: 60,
    officeSaturdayHalf: true,
    customDayRate: 0,
    customHourRate: 0,
    customWeekendDay: 0,
    kWd: 1.5,
    kWe: 2,
    kHl: 3,
    nightRate: 0.3,
  };
}

export function setupFromRow(raw: Record<string, unknown> | null | undefined): PaySetup {
  const payload = raw?.payload && typeof raw.payload === "object" ? raw.payload as Partial<PaySetup> : {};
  return cleanPaySetup({
    ...payload,
    standardDays: Number(raw?.standard_days) || payload.standardDays,
    hoursPerDay: Number(raw?.hours_per_day) || payload.hoursPerDay,
    startAt: String(payload.startAt || ""),
    morningEnd: String(raw?.morning_end || payload.morningEnd || ""),
    fullLeave: String(raw?.full_leave || payload.fullLeave || ""),
    lateAbsent: String(raw?.late_absent || payload.lateAbsent || ""),
    minStay: Number(raw?.min_stay) || payload.minStay,
    otPolicy: (raw?.ot_policy || payload.otPolicy) as PaySetup["otPolicy"],
    otBase: (raw?.ot_base || payload.otBase) as PaySetup["otBase"],
    mealCap: Number(raw?.meal_cap) || payload.mealCap,
    fieldOnExtra: raw?.field_on_extra == null ? payload.fieldOnExtra : raw.field_on_extra !== false,
    bhxhWorker: Number(raw?.bhxh_worker) || payload.bhxhWorker,
    bhxhCompany: Number(raw?.bhxh_company) || payload.bhxhCompany,
    bhxhFloor: Number(raw?.bhxh_floor) || payload.bhxhFloor,
    selfDeduct: Number(raw?.self_deduct) || payload.selfDeduct,
    dependentDeduct: Number(raw?.dependent_deduct) || payload.dependentDeduct,
    probationDays: Number(raw?.probation_days) || payload.probationDays,
    officeSaturdayHalf: raw?.office_saturday_half == null ? payload.officeSaturdayHalf : raw.office_saturday_half !== false,
  });
}

export function setupPayload(setup: PaySetup) {
  return {
    startAt: setup.startAt,
    field1: setup.field1,
    field2: setup.field2,
    field3: setup.field3,
    taxBrackets: setup.taxBrackets,
    customDayRate: setup.customDayRate,
    customHourRate: setup.customHourRate,
    customWeekendDay: setup.customWeekendDay,
    kWd: setup.kWd,
    kWe: setup.kWe,
    kHl: setup.kHl,
    nightRate: setup.nightRate,
  };
}

export function cleanPaySetup(input: Partial<PaySetup> | null | undefined): PaySetup {
  const base = defaultPaySetup();
  if (!input) return base;
  const days = Number(input.standardDays);
  return {
    ...base,
    ...input,
    standardDays: days === 25 || days === 26 ? days : base.standardDays,
    hoursPerDay: Number(input.hoursPerDay) > 0 ? Number(input.hoursPerDay) : base.hoursPerDay,
    startAt: /^\d{2}:\d{2}$/.test(String(input.startAt || "")) ? String(input.startAt) : base.startAt,
    otPolicy: input.otPolicy === "NORMAL" || input.otPolicy === "CUSTOM" ? input.otPolicy : "STATUTORY",
    otBase: input.otBase === "P1_PLUS_P3" || input.otBase === "FULL_GROSS" || input.otBase === "CUSTOM_FIXED" ? input.otBase : "P1_ONLY",
  };
}

export function marksFromSetup(setup: PaySetup) {
  return {
    morningEnd: setup.morningEnd,
    fullLeave: setup.fullLeave,
    lateAbsent: setup.lateAbsent,
    minStay: setup.minStay,
    officeSaturdayHalf: setup.officeSaturdayHalf,
  };
}

export function termsForPeriod<T extends { effective_on: string }>(rows: T[], period: string): T | null {
  const [year, mon] = period.split("-").map(Number);
  const end = new Date(Date.UTC(year, mon, 0)).toISOString().slice(0, 10);
  return termsOnDate(rows, end);
}

function termsOnDate<T extends { effective_on: string }>(rows: T[], date: string): T | null {
  const kept = rows
    .filter((row) => String(row.effective_on).slice(0, 10) <= date)
    .sort((a, b) => String(a.effective_on).localeCompare(String(b.effective_on)));
  return kept[kept.length - 1] || null;
}

export function mergePayTerms<T extends Record<string, unknown>>(current: T | null | undefined, hist: Record<string, unknown> | null | undefined): T | undefined {
  if (!current && !hist) return undefined;
  if (!hist) return current || undefined;
  const out = { ...(current || {}) } as Record<string, unknown>;
  for (const [key, value] of Object.entries(hist)) {
    if (value == null || value === "") continue;
    out[key] = value;
  }
  return out as T;
}

const PAY_NUMS = ["p1_base", "p2_meal", "p2_field_daily", "p2_phone", "p2_responsibility", "p3_target", "probation_salary", "daily_rate", "base_pay"] as const;

export function blendPayTerms<T extends { effective_on: string }>(rows: T[], period: string, fallback: Partial<T>) {
  const [year, mon] = period.split("-").map(Number);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const sums: Record<string, number> = {};
  let latest: Record<string, unknown> = { ...fallback };
  for (let day = 1; day <= last; day += 1) {
    const date = `${period}-${String(day).padStart(2, "0")}`;
    const row = mergePayTerms(fallback as Record<string, unknown>, (termsOnDate(rows, date) || {}) as Record<string, unknown>) || fallback;
    latest = row as Record<string, unknown>;
    for (const key of PAY_NUMS) sums[key] = (sums[key] || 0) + (Number((row as Record<string, unknown>)[key]) || 0);
  }
  const blended = { ...latest } as Record<string, unknown>;
  for (const key of PAY_NUMS) blended[key] = Math.round((sums[key] || 0) / last);
  return blended as Partial<T> & Record<string, unknown>;
}

export function probationEndOn(started: string, days: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(started) || !(days > 0)) return "";
  const date = new Date(`${started}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
