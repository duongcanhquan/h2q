import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../..");

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

test("form lương có tên, đơn vị, hướng dẫn và làm mờ ô không dùng theo loại hợp đồng", () => {
  const board = read("components/manage/PeopleBoard.tsx");
  assert.match(board, /PAY_FIELDS/);
  assert.match(board, /payFieldUsed\(/);
  assert.match(board, /payChecklist\(/);
  assert.match(board, /Cần điền để tính đúng/);
  assert.match(board, /PAY_CHECKS\.bhxh/);
  assert.match(board, /PAY_CHECKS\.ck08/);
  assert.match(board, /OT_POLICY_GUIDE/);
  assert.match(board, /OT_BASE_GUIDE/);
  assert.match(board, /payExplain\(/);
  assert.match(board, /<details/);
  for (const key of ["bhxh", "ck08", "camp", "field", "ot_policy", "ot_base"]) assert.match(board, new RegExp(`explain\\.${key}`), key);
  assert.doesNotMatch(board, /Lưu động mức/);
  assert.match(board, /onChange=\{\(event\) => setDraft\(readDraft\(event\.currentTarget\)\)\}/);
  for (const name of ["P1", "Ăn ca", "Điện thoại", "Trách nhiệm", "P3", "Lương thử việc", "Đơn giá thời vụ", "Người phụ thuộc"]) {
    assert.doesNotMatch(board, new RegExp(`placeholder="${name}"`), name);
  }
});

test("bảng tháng có hướng dẫn từng ô và tách từng khoản lương", () => {
  const board = read("components/manage/PeopleBoard.tsx");
  assert.match(board, /payMonthHints\(/);
  for (const label of ["Ăn ca", "Lưu động", "Điện thoại, trách nhiệm", "P3 × K", "Làm thêm", "Tạm ứng và trừ"]) {
    assert.match(board, new RegExp(`\\["${label}"`), label);
  }
  assert.match(board, /Chốt công tháng để ra thực lĩnh/);
  const route = read("app/api/payroll/route.ts");
  assert.match(route, /phoneAllow: slip3\?\.phone/);
  assert.match(route, /p3Pay: slip3\?\.p3/);
  assert.match(route, /mealCap: setup\.mealCap/);
  assert.match(route, /standardDays: setup\.standardDays/);
});

test("hệ số K = 0 giữ nguyên là không có P3, không bị đổi thành 1", () => {
  const route = read("app/api/payroll/route.ts");
  assert.doesNotMatch(route, /kpi_k: kpi \|\| 1/);
  assert.doesNotMatch(route, /Number\(monthIn\?\.kpi_k\) \|\| 1/);
  const board = read("components/manage/PeopleBoard.tsx");
  assert.doesNotMatch(board, /person\.kpiK \|\| 1/);
});
