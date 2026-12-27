import type { OtBase, OtPolicy, PaySetup } from "./pay-setup.ts";

export type ContractType = "OFFICIAL" | "PROBATION" | "SEASONAL" | "";

export type PayProfile = {
  contractType: ContractType;
  khoi: string;
  p1: number;
  meal: number;
  fieldDaily: number;
  phone: number;
  responsibility: number;
  p3: number;
  probationSalary: number;
  dailyRate: number;
  camp: boolean;
  bhxh: boolean;
  dependents: number;
  ck08: boolean;
  payKind: "thang" | "ngay";
  basePay: number;
  otPolicy?: OtPolicy;
  otBase?: OtBase;
};

export type PayMonth = {
  workDays: number;
  paidLeaveDays: number;
  fieldDays: number;
  extraDaysNormal: number;
  extraDaysWeekend: number;
  extraDaysHoliday: number;
  otWeekdayHrs: number;
  otWeekendHrs: number;
  otHolidayHrs: number;
  nightHrs: number;
  kpiK: number;
  bonus: number;
  advance: number;
  deduction: number;
};

export type StaffSlip = {
  dayUnits: number;
  base: number;
  meal: number;
  field: number;
  phone: number;
  p3: number;
  overtime: number;
  otTaxFree: number;
  bonus: number;
  gross: number;
  bhxhWorker: number;
  bhxhCompany: number;
  tax: number;
  deduction: number;
  net: number;
  missing: boolean;
};

function money(value: number) {
  return Math.round(value);
}

function ratio(part: number, days: number) {
  return days > 0 ? part / days : 0;
}

export function grossTarget(profile: PayProfile, setup: PaySetup) {
  return profile.p1 + profile.meal + profile.fieldDaily * setup.standardDays + profile.phone + profile.responsibility + profile.p3;
}

export function hourRate(profile: PayProfile, setup: PaySetup) {
  const days = setup.standardDays > 0 ? setup.standardDays : 26;
  const hours = setup.hoursPerDay > 0 ? setup.hoursPerDay : 8;
  const base = profile.otBase || setup.otBase;
  if (profile.contractType === "PROBATION") return profile.probationSalary / days / hours;
  if (profile.contractType === "SEASONAL") return profile.dailyRate / hours;
  if (base === "CUSTOM_FIXED") return setup.customHourRate;
  if (base === "P1_PLUS_P3") return (profile.p1 + profile.p3) / days / hours;
  if (base === "FULL_GROSS") return grossTarget(profile, setup) / days / hours;
  return profile.p1 / days / hours;
}

export function dayRate(profile: PayProfile, setup: PaySetup) {
  const days = setup.standardDays > 0 ? setup.standardDays : 26;
  const base = profile.otBase || setup.otBase;
  if (profile.contractType === "PROBATION") return profile.probationSalary / days;
  if (profile.contractType === "SEASONAL") return profile.dailyRate;
  if (base === "CUSTOM_FIXED") return setup.customDayRate;
  if (base === "P1_PLUS_P3") return (profile.p1 + profile.p3) / days;
  if (base === "FULL_GROSS") return grossTarget(profile, setup) / days;
  return profile.p1 / days;
}

function factors(setup: PaySetup, policy: OtPolicy) {
  if (policy === "NORMAL") return { wd: 1, we: 1, hl: 1, night: 0 };
  if (policy === "CUSTOM") return { wd: setup.kWd, we: setup.kWe, hl: setup.kHl, night: setup.nightRate };
  return { wd: 1.5, we: 2, hl: 3, night: 0.3 };
}

export function progressiveTax(taxable: number, brackets: PaySetup["taxBrackets"]) {
  let left = Math.max(0, taxable);
  let tax = 0;
  let floor = 0;
  for (const step of brackets) {
    const span = Math.min(left, step.upTo - floor);
    if (span <= 0) break;
    tax += span * step.rate;
    left -= span;
    floor = step.upTo;
    if (left <= 0) break;
  }
  return money(tax);
}

export function staffPay(profile: PayProfile, month: PayMonth, setup: PaySetup): StaffSlip {
  const empty: StaffSlip = {
    dayUnits: 0, base: 0, meal: 0, field: 0, phone: 0, p3: 0, overtime: 0, otTaxFree: 0,
    bonus: money(month.bonus), gross: 0, bhxhWorker: 0, bhxhCompany: 0, tax: 0,
    deduction: money(month.deduction + month.advance), net: 0, missing: true,
  };
  if (profile.contractType === "OFFICIAL" && profile.p1 <= 0) return empty;
  if (profile.contractType === "PROBATION" && profile.probationSalary <= 0) return empty;
  if (profile.contractType === "SEASONAL" && profile.dailyRate <= 0) return empty;
  if (!profile.contractType) return empty;

  const days = setup.standardDays > 0 ? setup.standardDays : 26;
  const fixed = profile.khoi === "quan_tri";
  const paid = fixed ? days : month.workDays + month.paidLeaveDays;
  const workRatio = fixed ? 1 : ratio(month.workDays, days);
  const paidRatio = fixed ? 1 : Math.min(1, ratio(paid, days));
  const k = Number.isFinite(month.kpiK) ? month.kpiK : 1;
  const policy = profile.otPolicy || setup.otPolicy;
  const rate = factors(setup, policy);
  const dRate = dayRate(profile, setup);
  const hRate = hourRate(profile, setup);

  let base = 0;
  let meal = 0;
  let field = 0;
  let phone = 0;
  let p3 = 0;
  if (profile.contractType === "OFFICIAL") {
    base = money(profile.p1 * paidRatio);
    meal = money(Math.min(profile.meal, setup.mealCap) * workRatio);
    const fieldDays = profile.camp || fixed ? 0 : month.fieldDays + (setup.fieldOnExtra ? month.extraDaysNormal + month.extraDaysWeekend + month.extraDaysHoliday : 0);
    field = money(profile.camp || fixed ? 0 : profile.fieldDaily * fieldDays);
    phone = money((profile.phone + profile.responsibility) * workRatio);
    p3 = money(profile.p3 * workRatio * k);
  } else if (profile.contractType === "PROBATION") {
    base = money(profile.probationSalary * paidRatio);
  } else {
    base = money(profile.dailyRate * (fixed ? days : month.workDays));
  }

  const holidayPay = policy === "STATUTORY" ? dRate * month.extraDaysHoliday : 0;
  const extraDays = dRate * (
    month.extraDaysNormal * rate.wd
    + month.extraDaysWeekend * rate.we
    + month.extraDaysHoliday * rate.hl
  ) + holidayPay;
  const extraHours = hRate * (
    month.otWeekdayHrs * rate.wd
    + month.otWeekendHrs * rate.we
    + month.otHolidayHrs * rate.hl
  );
  const night = hRate * month.nightHrs * rate.night;
  const overtime = fixed ? 0 : money(extraDays + extraHours + night);
  const fullHour = hRate * (month.otWeekdayHrs + month.otWeekendHrs + month.otHolidayHrs);
  const fullDay = dRate * (month.extraDaysNormal + month.extraDaysWeekend + month.extraDaysHoliday);
  const otTaxFree = fixed || policy === "NORMAL" ? 0 : money(Math.max(0, overtime - fullHour - fullDay));

  const bonus = money(month.bonus);
  const gross = money(base + meal + field + phone + p3 + overtime + bonus);
  const bhxhBase = profile.bhxh && profile.contractType === "OFFICIAL" ? Math.max(profile.p1, setup.bhxhFloor) : 0;
  const bhxhWorker = profile.bhxh && profile.contractType === "OFFICIAL" ? money(setup.bhxhWorker * bhxhBase) : 0;
  const bhxhCompany = profile.bhxh && profile.contractType === "OFFICIAL" ? money(setup.bhxhCompany * bhxhBase) : 0;

  let tax = 0;
  if (profile.contractType === "OFFICIAL") {
    const exempt = meal + field + phone + otTaxFree;
    const taxable = Math.max(0, gross - exempt - bhxhWorker - setup.selfDeduct - setup.dependentDeduct * profile.dependents);
    tax = progressiveTax(taxable, setup.taxBrackets);
  } else if (!profile.ck08 && gross >= 2_000_000) {
    tax = money(gross * 0.1);
  }

  const cut = money(month.deduction + month.advance);
  const net = Math.max(0, gross - bhxhWorker - tax - cut);
  return {
    dayUnits: fixed ? days : month.workDays,
    base,
    meal,
    field,
    phone,
    p3,
    overtime,
    otTaxFree,
    bonus,
    gross,
    bhxhWorker,
    bhxhCompany,
    tax,
    deduction: cut,
    net,
    missing: false,
  };
}
