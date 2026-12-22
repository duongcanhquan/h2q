import assert from "node:assert/strict";
import { test } from "node:test";
import { clearDiskCache, keepOnDisk } from "./cache.ts";

test("giữ trên máy các màn hay mở lại, không chỉ danh sách công trình rút gọn", () => {
  assert.equal(keepOnDisk("/api/auth/session"), true);
  assert.equal(keepOnDisk("/api/projects?lite=1"), true);
  assert.equal(keepOnDisk("/api/admin/overview"), true);
  assert.equal(keepOnDisk("/api/admin/users"), true);
  assert.equal(keepOnDisk("/api/papers?project=CT-01&date=2026-12-20"), true);
  assert.equal(keepOnDisk("/api/payroll?period=2026-12"), true);
  assert.equal(keepOnDisk("/api/surveys"), true);
  assert.equal(keepOnDisk("/api/projects/CT-01/day?date=2026-12-20"), true);
  assert.equal(keepOnDisk("/api/registers/control"), true);
  assert.equal(keepOnDisk("/api/auth/login"), false);
});

test("đăng xuất xóa cache trên máy, không để người sau đọc lương", () => {
  const removed: string[] = [];
  clearDiskCache({
    removeItem(key: string) {
      removed.push(key);
    },
  });
  assert.deepEqual(removed, ["h2q-cache"]);
});
