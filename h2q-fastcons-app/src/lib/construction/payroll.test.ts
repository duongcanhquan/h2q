import assert from "node:assert/strict";
import { test } from "node:test";
import { assertJournal } from "./ledger.ts";
import { payrollDate, payrollFor, payrollJournal, type PayTerms } from "./payroll.ts";

const month: PayTerms = { payKind: "thang", basePay: 26_000_000, standardDays: 26, otWeekday: 1.5, otWeekend: 2 };

test("lương tháng trừ ngày vắng, tăng ca ngày thường và cuối tuần", () => {
  const slip = payrollFor(month, [
    { date: "2026-12-16", status: "Có mặt", overtimeMinutes: 120 },
    { date: "2026-12-17", status: "Vắng", overtimeMinutes: 0 },
    { date: "2026-12-19", status: "Có mặt", overtimeMinutes: 60 },
  ], 500_000, 100_000);
  assert.equal(slip.base, 25_000_000);
  assert.equal(slip.overtime, 375_000 + 250_000);
  assert.equal(slip.net, 25_000_000 + 625_000 + 500_000 - 100_000);
  assert.equal(slip.missing, false);
});

test("làm bù thứ bảy vẫn một ngày công, tăng ca nhân hệ số cuối tuần", () => {
  const slip = payrollFor(month, [
    { date: "2026-12-26", status: "Có mặt", overtimeMinutes: 90 },
  ]);
  assert.equal(slip.dayUnits, 1);
  assert.equal(slip.overtime, Math.round((26_000_000 / 26 / 8) * 1.5 * 2));
});

test("lương ngày và nửa ngày", () => {
  const slip = payrollFor({ ...month, payKind: "ngay", basePay: 500_000 }, [
    { date: "2026-12-16", status: "Có mặt", overtimeMinutes: 0 },
    { date: "2026-12-17", status: "Nửa ngày", overtimeMinutes: 0 },
  ]);
  assert.equal(slip.dayUnits, 1.5);
  assert.equal(slip.base, 750_000);
});

test("chưa chấm công thì chưa có lương tháng", () => {
  const slip = payrollFor(month, []);
  assert.equal(slip.base, 0);
  assert.equal(slip.missing, true);
});

test("phiếu lương cân nợ có và ghi tên người vào 334", () => {
  const lines = payrollJournal([{ name: "An", net: 1_000_000 }, { name: "Bình", net: 0 }]);
  assert.equal(lines.length, 2);
  assert.equal(lines[1].partner, "An");
  assert.doesNotThrow(() => assertJournal(lines));
});

test("ngày chứng từ lương nằm trong tháng", () => {
  assert.equal(payrollDate("2026-12", "2026-12-16"), "2026-12-16");
  assert.equal(payrollDate("2026-11", "2026-12-16"), "2026-11-30");
});
