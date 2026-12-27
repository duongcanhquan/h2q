import assert from "node:assert/strict";
import { test } from "node:test";
import { payrollFor, type PayTerms } from "./payroll.ts";
import { defaultPaySetup } from "./pay-setup.ts";
import { hourRate, staffPay, type PayProfile, type PayMonth } from "./pay-engine.ts";

const official: PayProfile = {
  contractType: "OFFICIAL",
  khoi: "ky_thuat",
  p1: 6_500_000,
  meal: 1_200_000,
  fieldDaily: 150_000,
  phone: 500_000,
  responsibility: 0,
  p3: 5_050_000,
  probationSalary: 0,
  dailyRate: 0,
  camp: false,
  bhxh: true,
  dependents: 0,
  ck08: false,
  payKind: "thang",
  basePay: 0,
};

const fullMonth: PayMonth = {
  workDays: 25,
  paidLeaveDays: 0,
  fieldDays: 25,
  extraDaysNormal: 0,
  extraDaysWeekend: 2,
  extraDaysHoliday: 0,
  otWeekdayHrs: 10,
  otWeekendHrs: 0,
  otHolidayHrs: 0,
  nightHrs: 0,
  kpiK: 1,
  bonus: 0,
  advance: 0,
  deduction: 0,
};

test("người mẫu chính thức P1 6,5 triệu đóng BHXH 682500 và 1397500", () => {
  const setup = { ...defaultPaySetup(), standardDays: 25 };
  const slip = staffPay(official, { ...fullMonth, extraDaysWeekend: 0, otWeekdayHrs: 0, fieldDays: 25 }, setup);
  assert.equal(slip.bhxhWorker, 682_500);
  assert.equal(slip.bhxhCompany, 1_397_500);
  assert.equal(slip.gross, 17_000_000);
  assert.equal(slip.missing, false);
});

test("làm thêm 2 ngày chủ nhật và 10 giờ ngày thường khớp chế độ luật nền P1 chuẩn 25", () => {
  const setup = { ...defaultPaySetup(), standardDays: 25, otPolicy: "STATUTORY" as const, otBase: "P1_ONLY" as const };
  const slip = staffPay(official, fullMonth, setup);
  assert.equal(slip.overtime, 1_527_500);
  assert.equal(slip.otTaxFree, 682_500);
});

test("đổi ngày công chuẩn 25 và 26 thì đơn giá giờ đổi theo", () => {
  const a = hourRate(official, { ...defaultPaySetup(), standardDays: 25, otBase: "P1_ONLY" });
  const b = hourRate(official, { ...defaultPaySetup(), standardDays: 26, otBase: "P1_ONLY" });
  assert.equal(a, 6_500_000 / 25 / 8);
  assert.equal(b, 6_500_000 / 26 / 8);
  assert.notEqual(a, b);
});

test("đổi chế độ làm thêm thì tiền làm thêm đổi theo", () => {
  const law = staffPay(official, fullMonth, { ...defaultPaySetup(), standardDays: 25, otPolicy: "STATUTORY", otBase: "P1_ONLY" });
  const normal = staffPay(official, fullMonth, { ...defaultPaySetup(), standardDays: 25, otPolicy: "NORMAL", otBase: "FULL_GROSS" });
  assert.equal(normal.overtime, 2_210_000);
  assert.notEqual(law.overtime, normal.overtime);
});

test("thử việc lấy lương thử việc, thời vụ lấy đơn giá ngày", () => {
  const setup = { ...defaultPaySetup(), standardDays: 25 };
  const probation = staffPay({ ...official, contractType: "PROBATION", p1: 0, probationSalary: 8_000_000, bhxh: false }, { ...fullMonth, extraDaysWeekend: 0, otWeekdayHrs: 0, fieldDays: 0 }, setup);
  assert.equal(probation.base, 8_000_000);
  assert.equal(probation.tax, 800_000);
  const seasonal = staffPay({ ...official, contractType: "SEASONAL", p1: 0, dailyRate: 500_000, bhxh: false }, { ...fullMonth, workDays: 10, extraDaysWeekend: 0, otWeekdayHrs: 0, fieldDays: 0 }, setup);
  assert.equal(seasonal.base, 5_000_000);
});

test("làm ngày lễ theo luật hưởng 400 phần trăm", () => {
  const setup = { ...defaultPaySetup(), standardDays: 25, otPolicy: "STATUTORY" as const, otBase: "P1_ONLY" as const };
  const slip = staffPay(official, { ...fullMonth, extraDaysWeekend: 0, extraDaysHoliday: 1, otWeekdayHrs: 0 }, setup);
  const day = 6_500_000 / 25;
  assert.equal(slip.overtime, Math.round(day * 4));
});

test("hồ sơ chính thức thiếu P1 thì báo thiếu, không bịa lương", () => {
  const slip = staffPay({ ...official, p1: 0 }, fullMonth, defaultPaySetup());
  assert.equal(slip.missing, true);
  assert.equal(slip.net, 0);
});

test("giờ đêm không bị trừ đôi khi tách phần miễn thuế", () => {
  const setup = { ...defaultPaySetup(), standardDays: 25, otPolicy: "STATUTORY" as const, otBase: "P1_ONLY" as const };
  const slip = staffPay(official, { ...fullMonth, extraDaysWeekend: 0, otWeekdayHrs: 2, nightHrs: 2 }, setup);
  const hour = 6_500_000 / 25 / 8;
  assert.equal(slip.overtime, Math.round(hour * 2 * 1.5 + hour * 2 * 0.3));
  assert.equal(slip.otTaxFree, Math.round(hour * 2 * 0.5 + hour * 2 * 0.3));
});

test("công đủ tháng cộng phép không vượt lương tháng", () => {
  const setup = { ...defaultPaySetup(), standardDays: 26 };
  const slip = staffPay(official, { ...fullMonth, workDays: 26, paidLeaveDays: 1, extraDaysWeekend: 0, otWeekdayHrs: 0, fieldDays: 0 }, setup);
  assert.equal(slip.base, 6_500_000);
});

test("P1 dưới sàn BHXH thì đóng trên sàn", () => {
  const setup = defaultPaySetup();
  const slip = staffPay({ ...official, p1: 4_000_000 }, { ...fullMonth, extraDaysWeekend: 0, otWeekdayHrs: 0, fieldDays: 0 }, setup);
  assert.equal(slip.bhxhWorker, Math.round(0.105 * 5_310_000));
  assert.equal(slip.bhxhCompany, Math.round(0.215 * 5_310_000));
});

test("khối quản trị nhận đủ lương tháng dù không có ngày công", () => {
  const setup = { ...defaultPaySetup(), standardDays: 26 };
  const slip = staffPay(
    { ...official, khoi: "quan_tri", fieldDaily: 150_000 },
    { ...fullMonth, workDays: 0, paidLeaveDays: 0, fieldDays: 10, extraDaysWeekend: 2, otWeekdayHrs: 8, nightHrs: 1 },
    setup,
  );
  assert.equal(slip.missing, false);
  assert.equal(slip.base, 6_500_000);
  assert.equal(slip.meal, 1_200_000);
  assert.equal(slip.phone, 500_000);
  assert.equal(slip.p3, 5_050_000);
  assert.equal(slip.field, 0);
  assert.equal(slip.overtime, 0);
  assert.equal(slip.gross, 13_250_000);
});

test("công nhân chưa gắn thời vụ vẫn ra lương theo công thức cũ", () => {
  const terms: PayTerms = { payKind: "thang", basePay: 26_000_000, standardDays: 26, otWeekday: 1.5, otWeekend: 2 };
  const slip = payrollFor(terms, [
    { date: "2026-12-16", status: "Có mặt", overtimeMinutes: 0 },
    { date: "2026-12-17", status: "Vắng", overtimeMinutes: 0 },
  ]);
  assert.equal(slip.base, 25_000_000);
});
