import assert from "node:assert/strict";
import { test } from "node:test";
import { companyProgress, dayBars, dayLabour, taskSplit, valueProgress } from "./chart-series.ts";

test("tiến độ công ty lấy trung bình công trình đang mở", () => {
  assert.deepEqual(companyProgress([
    { status: "Đang thi công", percent: 40 },
    { status: "Đang thi công", percent: 80 },
    { status: "Hoàn thành", percent: 100 },
    { status: "Đã hủy", percent: 10 },
  ]), { open: 2, done: 1, average: 60 });
  assert.deepEqual(companyProgress([
    { status: "Đang thi công", percent: 50 },
    { status: "Đang chuẩn bị", percent: 0 },
    { status: "Tạm dừng", percent: 20 },
  ]), { open: 2, done: 0, average: 35 });
});

test("cột ngày lấy 14 ngày gần nhất, việc và vấn đề tách nhau", () => {
  const days = Array.from({ length: 16 }, (_, index) => ({
    date: `2026-12-${String(index + 1).padStart(2, "0")}`,
    lines: index === 15 ? [{}, {}] : [{}],
    issues: index === 15 ? ["vướng"] : [],
    labour: index === 15 ? 6 : null,
  }));
  const bars = dayBars(days);
  assert.equal(bars.length, 14);
  assert.equal(bars[0].date, "2026-12-03");
  assert.deepEqual(bars[13], { date: "2026-12-16", work: 2, issues: 1, labour: 6 });
});

test("số người trong ngày lấy nhật ký, thiếu thì lấy chấm công", () => {
  assert.equal(dayLabour(6, 4), 6);
  assert.equal(dayLabour(0, 4), 4);
  assert.equal(dayLabour(null, 0), 0);
});

test("tiến độ dự toán theo giá trị, không cộng lẫn đơn vị", () => {
  assert.equal(valueProgress([
    { planned_qty: 10, rate: 1000, executed_qty: 5 },
    { planned_qty: 4, rate: 500, executed_qty: 8 },
  ]), 58);
  assert.equal(valueProgress([]), null);
  assert.equal(valueProgress([
    { planned_qty: 10, rate: 0, executed_qty: 5 },
    { planned_qty: 10, rate: 0, executed_qty: 10 },
  ]), 75);
});

test("hạng mục nhóm không vào tỷ lệ xong", () => {
  assert.deepEqual(taskSplit([
    { status: "Completed", is_group: 0 },
    { status: "Open", is_group: 0 },
    { status: "Open", is_group: 1 },
  ]), { done: 1, open: 1, total: 2 });
  assert.deepEqual(taskSplit([
    { status: "Open", actual_end: "2026-12-18", is_group: 0 },
    { status: "Open", actual_end: null, is_group: 0 },
  ]), { done: 1, open: 1, total: 2 });
});
