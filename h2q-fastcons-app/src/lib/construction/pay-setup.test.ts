import assert from "node:assert/strict";
import { test } from "node:test";
import { blendPayTerms, mergePayTerms, probationEndOn, setupFromRow, setupPayload, termsForPeriod } from "./pay-setup.ts";

test("cài đặt đọc payload lưu động và hệ số", () => {
  const setup = setupFromRow({
    standard_days: 26,
    hours_per_day: 8,
    payload: { field1: 160_000, kWd: 1.6, nightRate: 0.25, customHourRate: 50_000 },
  });
  assert.equal(setup.standardDays, 26);
  assert.equal(setup.field1, 160_000);
  assert.equal(setup.kWd, 1.6);
  assert.equal(setup.nightRate, 0.25);
  assert.equal(setup.customHourRate, 50_000);
});

test("lưu cài đặt giữ số phụ cấp trong payload", () => {
  const payload = setupPayload(setupFromRow({ payload: { field2: 210_000, kHl: 3.5 } }));
  assert.equal(payload.field2, 210_000);
  assert.equal(payload.kHl, 3.5);
});

test("cài đặt đọc giờ vào chuẩn", () => {
  const setup = setupFromRow({ payload: { startAt: "08:00" } });
  assert.equal(setup.startAt, "08:00");
});

test("lịch sử lương lấy mức hiệu lực cuối kỳ", () => {
  const row = termsForPeriod([
    { effective_on: "2026-12-01", p1_base: 6_000_000 },
    { effective_on: "2026-12-15", p1_base: 7_000_000 },
    { effective_on: "2027-01-01", p1_base: 8_000_000 },
  ], "2026-12");
  assert.equal(row?.p1_base, 7_000_000);
});

test("lịch sử trống không đè hồ sơ đang dùng", () => {
  const merged = mergePayTerms(
    { worker_id: "a", p1_base: 6_500_000, khoi: "ky_thuat", contract_type: "OFFICIAL" },
    { worker_id: "a", effective_on: "2026-12-01", p1_base: null, khoi: null, contract_type: null },
  );
  assert.equal(merged.p1_base, 6_500_000);
  assert.equal(merged.khoi, "ky_thuat");
  assert.equal(merged.contract_type, "OFFICIAL");
});

test("thử việc trống ngày hết thì cộng số ngày cài đặt", () => {
  assert.equal(probationEndOn("2026-12-01", 60), "2027-01-30");
  assert.equal(probationEndOn("", 60), "");
});

test("đổi P1 giữa tháng thì bình quân theo ngày hiệu lực", () => {
  const blended = blendPayTerms([
    { effective_on: "2026-12-01", p1_base: 6_000_000, p2_meal: 1_200_000, p3_target: 0 },
    { effective_on: "2026-12-16", p1_base: 8_000_000, p2_meal: 1_200_000, p3_target: 0 },
  ], "2026-12", { p1_base: 6_000_000, p2_meal: 1_200_000, p3_target: 0 });
  const expected = Math.round((15 * 6_000_000 + 16 * 8_000_000) / 31);
  assert.equal(blended.p1_base, expected);
});
