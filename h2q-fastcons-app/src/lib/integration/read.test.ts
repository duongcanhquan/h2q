import assert from "node:assert/strict";
import { test } from "node:test";
import { countsTowardProgress, daySpan, fileTypeOf, pageQuery, periodRange, progressPercent, projectStatus } from "./read.ts";

test("trang tối đa 100 dòng", () => {
  assert.deepEqual(pageQuery(new URLSearchParams("page=2&limit=500")), { page: 2, limit: 100, from: 100, to: 199 });
});

test("trạng thái nhận cả tiếng Việt", () => {
  assert.equal(projectStatus("Đang chạy"), "Open");
  assert.equal(projectStatus("Completed"), "Completed");
});

test("kỳ báo cáo không quá 62 ngày", () => {
  assert.equal(daySpan("2026-12-01", "2026-12-03"), 2);
  assert.equal(daySpan("2026-01-01", "2026-04-01"), null);
  assert.deepEqual(periodRange("week", "", "", "2026-12-17"), { from: "2026-12-11", to: "2026-12-17" });
});

test("tiến độ theo giá trị dự toán, không cộng lẫn đơn vị", () => {
  assert.equal(progressPercent([
    { planned: 10, rate: 1000, done: 5 },
    { planned: 4, rate: 500, done: 8 },
  ]), 58);
  assert.equal(progressPercent([]), null);
  assert.equal(countsTowardProgress("nghiem_thu", "Approved"), false);
  assert.equal(countsTowardProgress("thuc_hien", "Pending Approval"), true);
});

test("đuôi file lấy từ link", () => {
  assert.equal(fileTypeOf("https://files.example/a/ho-so.PDF?token=1"), "pdf");
  assert.equal(fileTypeOf("/api/files?key=user%2Fhien-truong%2Fa.jpg"), "jpg");
  assert.equal(fileTypeOf("/api/integration/files?key=user%2Fhien-truong%2Fa.jpg"), "jpg");
});
