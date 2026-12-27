import assert from "node:assert/strict";
import { test } from "node:test";
import { clearDiskCache, getJson, invalidate, invalidateAfterMutation, keepOnDisk } from "./cache.ts";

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
  assert.equal(keepOnDisk("/api/attendance/mine"), true);
  assert.equal(keepOnDisk("/api/attendance/month?period=2026-12"), true);
  assert.equal(keepOnDisk("/api/attendance/claims?period=2026-12"), true);
  assert.equal(keepOnDisk("/api/pay-setup"), true);
  assert.equal(keepOnDisk("/api/auth/login"), false);
});

test("tải lại sau khi lưu không lấy danh sách cũ đang tải dở", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  let releaseFirst: (() => void) | undefined;
  const first = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  globalThis.fetch = (async () => {
    calls += 1;
    if (calls === 1) {
      await first;
      return {
        ok: true,
        status: 200,
        json: async () => ({ customers: [{ name: "Meiko", site_lat: null }] }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ customers: [{ name: "Meiko", site_lat: 21.02 }] }),
    };
  }) as typeof fetch;
  try {
    clearDiskCache();
    const pending = getJson("/api/directory");
    invalidate("/api/directory");
    const fresh = getJson("/api/directory", true);
    releaseFirst?.();
    await pending;
    const next = await fresh;
    assert.equal((next.body as { customers: { site_lat: number | null }[] }).customers[0]?.site_lat, 21.02);
    const again = await getJson("/api/directory");
    assert.equal((again.body as { customers: { site_lat: number | null }[] }).customers[0]?.site_lat, 21.02);
  } finally {
    globalThis.fetch = original;
    clearDiskCache();
  }
});

test("lưu chấm công thì tải lại lương và tổng kết tháng", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => ({ n: calls }) };
  }) as typeof fetch;
  try {
    clearDiskCache();
    await getJson("/api/payroll?period=2026-12");
    await getJson("/api/attendance/month?period=2026-12");
    invalidateAfterMutation("/api/attendance/mine");
    const pay = await getJson("/api/payroll?period=2026-12");
    const month = await getJson("/api/attendance/month?period=2026-12");
    assert.equal((pay.body as { n: number }).n, 3);
    assert.equal((month.body as { n: number }).n, 4);
  } finally {
    globalThis.fetch = original;
    clearDiskCache();
  }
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
