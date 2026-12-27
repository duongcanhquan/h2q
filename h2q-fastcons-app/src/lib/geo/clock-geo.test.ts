import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetGeoOk, geoAlreadyAllowed, geoDenied, geoRemembered, rememberGeoOk } from "./clock-geo.ts";

function memoryStore(start: Record<string, string> = {}) {
  const data = { ...start };
  return {
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    removeItem(key: string) {
      delete data[key];
    },
  };
}

test("trình duyệt đã cho phép thì lấy vị trí im lặng", async () => {
  const allowed = await geoAlreadyAllowed({
    permissions: { query: async () => ({ state: "granted" }) },
  });
  assert.equal(allowed, true);
});

test("trình duyệt từ chối thì không lấy vị trí lúc mở màn", async () => {
  const allowed = await geoAlreadyAllowed({
    permissions: { query: async () => ({ state: "denied" }) },
  });
  assert.equal(allowed, false);
});

test("Safari không hỏi được quyền thì mở màn không gọi GPS", async () => {
  const store = memoryStore();
  rememberGeoOk(store);
  assert.equal(geoRemembered(store), true);
  const allowed = await geoAlreadyAllowed({
    permissions: { query: async () => { throw new Error("unsupported"); } },
  });
  assert.equal(allowed, false);
});

test("Safari chưa nhớ quyền thì mở màn không gọi GPS", async () => {
  const allowed = await geoAlreadyAllowed({
    permissions: { query: async () => { throw new Error("unsupported"); } },
  });
  assert.equal(allowed, false);
});

test("máy không có Permissions API thì mở màn không gọi GPS", async () => {
  assert.equal(await geoAlreadyAllowed({}), false);
  assert.equal(await geoAlreadyAllowed(undefined), false);
});

test("chưa từng cho phép thì mở màn không gọi GPS", async () => {
  const allowed = await geoAlreadyAllowed({
    permissions: { query: async () => ({ state: "prompt" }) },
  });
  assert.equal(allowed, false);
});

test("trình duyệt hỏi lại thì không lấy GPS lúc mở dù máy từng nhớ", async () => {
  const allowed = await geoAlreadyAllowed({
    permissions: { query: async () => ({ state: "prompt" }) },
  });
  assert.equal(allowed, false);
});

test("bị thu hồi quyền thì xóa nhớ trên máy", () => {
  const store = memoryStore();
  rememberGeoOk(store);
  forgetGeoOk(store);
  assert.equal(geoRemembered(store), false);
  assert.equal(geoDenied(1), true);
  assert.equal(geoDenied(3), false);
});
