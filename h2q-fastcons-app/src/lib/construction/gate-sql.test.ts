import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const migrations = join(import.meta.dirname, "../../../supabase/migrations");

function sql(name: string) {
  return readFileSync(join(migrations, name), "utf8");
}

test("file hồ sơ vào cổng tạo project_staff trước khi gắn quyền đọc", () => {
  const text = sql("20261220160000_site_papers.sql");
  const createAt = text.indexOf("create table if not exists public.project_staff");
  const policyAt = text.indexOf("project_staff_read_safety");
  assert.ok(createAt >= 0, "thiếu tạo bảng project_staff");
  assert.ok(policyAt > createAt, "phải tạo project_staff trước policy");
});

test("file sửa hệ thống mới thêm cột kind trước khi cập nhật loại giấy", () => {
  const text = sql("20261220170000_fix_new_systems.sql");
  const addAt = text.indexOf("add column if not exists kind");
  const updateAt = text.indexOf("update public.worker_safety");
  const createAt = text.indexOf("create table if not exists public.project_staff");
  const policyAt = text.indexOf("project_staff_read_safety");
  assert.ok(addAt >= 0, "thiếu thêm cột kind");
  assert.ok(updateAt > addAt, "phải thêm cột kind trước khi update");
  assert.ok(createAt >= 0, "thiếu tạo bảng project_staff");
  assert.ok(policyAt > createAt, "phải tạo project_staff trước policy");
});
