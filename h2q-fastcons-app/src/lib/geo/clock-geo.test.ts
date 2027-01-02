import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetGeoOk, geoAlreadyAllowed, geoDenied, geoPermissionState, geoQuietReady, geoRemembered, phoneScreen, preciseTimeoutMs, readClockFix, rememberGeoOk } from "./clock-geo.ts";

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

test("vị trí chính xác lấy được thì không hỏi Wi-Fi", async () => {
  const calls: boolean[] = [];
  const fix = await readClockFix(async (precise) => {
    calls.push(precise);
    return { ok: true, lat: 10.1, lng: 106.2, accuracy: 12 };
  });
  assert.deepEqual(calls, [true]);
  assert.equal(fix?.lat, 10.1);
  assert.equal(fix?.accuracy, 12);
});

test("máy tính hết giờ GPS thì lấy vị trí Wi-Fi", async () => {
  const calls: boolean[] = [];
  const fix = await readClockFix(async (precise) => {
    calls.push(precise);
    if (precise) return { ok: false, code: 3 };
    return { ok: true, lat: 10.3, lng: 106.4, accuracy: 180 };
  });
  assert.deepEqual(calls, [true, false]);
  assert.equal(fix?.lng, 106.4);
  assert.equal(fix?.accuracy, 180);
});

test("máy không có GPS thì lấy vị trí Wi-Fi", async () => {
  const calls: boolean[] = [];
  const fix = await readClockFix(async (precise) => {
    calls.push(precise);
    if (precise) return { ok: false, code: 2 };
    return { ok: true, lat: 10.5, lng: 106.6, accuracy: 250 };
  });
  assert.deepEqual(calls, [true, false]);
  assert.equal(fix?.lat, 10.5);
});

test("từ chối quyền thì không hỏi lại Wi-Fi trong cùng lần chấm", async () => {
  const calls: boolean[] = [];
  const fix = await readClockFix(async (precise) => {
    calls.push(precise);
    return { ok: false, code: 1 };
  });
  assert.deepEqual(calls, [true]);
  assert.equal(fix, null);
});

test("điện thoại hết giờ GPS thì không hỏi Wi-Fi", async () => {
  const calls: boolean[] = [];
  const fix = await readClockFix(async (precise) => {
    calls.push(precise);
    return { ok: false, code: 3 };
  }, false);
  assert.deepEqual(calls, [true]);
  assert.equal(fix, null);
});

test("cả GPS và Wi-Fi đều không lấy được thì trả về trống", async () => {
  const calls: boolean[] = [];
  const fix = await readClockFix(async (precise) => {
    calls.push(precise);
    return { ok: false, code: precise ? 3 : 2 };
  });
  assert.deepEqual(calls, [true, false]);
  assert.equal(fix, null);
});

test("máy tính chờ GPS ngắn hơn điện thoại rồi mới lấy Wi-Fi", () => {
  assert.equal(preciseTimeoutMs(true), 12_000);
  assert.equal(preciseTimeoutMs(false), 4_000);
});

test("màn hẹp hơn 1024px được coi là điện thoại", () => {
  const calls: string[] = [];
  const phone = phoneScreen({
    matchMedia(query: string) {
      calls.push(query);
      return { matches: query === "(max-width: 1023px)" };
    },
  });
  assert.deepEqual(calls, ["(max-width: 1023px)"]);
  assert.equal(phone, true);
  assert.equal(phoneScreen({ matchMedia: () => ({ matches: false }) }), false);
});

test("đã cho phép hoặc máy từng nhớ thì lần sau lấy vị trí không hỏi lại", async () => {
  assert.equal(await geoPermissionState({ permissions: { query: async () => ({ state: "granted" }) } }), "granted");
  assert.equal(await geoQuietReady({ permissions: { query: async () => ({ state: "granted" }) } }, memoryStore()), true);
  const store = memoryStore();
  rememberGeoOk(store);
  assert.equal(await geoQuietReady({ permissions: { query: async () => { throw new Error("unsupported"); } } }, store), true);
  assert.equal(await geoQuietReady({}, store), true);
  assert.equal(await geoQuietReady({ permissions: { query: async () => ({ state: "denied" }) } }, store), false);
  assert.equal(await geoQuietReady({ permissions: { query: async () => ({ state: "prompt" }) } }, store), true);
  assert.equal(await geoQuietReady({ permissions: { query: async () => ({ state: "prompt" }) } }, memoryStore()), false);
  assert.equal(await geoQuietReady({ permissions: { query: async () => { throw new Error("unsupported"); } } }, memoryStore()), false);
});

test("đăng nhập lại mà máy đã nhớ quyền thì vẫn lấy vị trí, dù trình duyệt báo hỏi lại", async () => {
  const store = memoryStore();
  rememberGeoOk(store);
  assert.equal(await geoQuietReady({ permissions: { query: async () => ({ state: "prompt" }) } }, store), true);
});

test("trình duyệt hỏi quyền mà không trả lời thì coi như chưa rõ", { timeout: 2000 }, async () => {
  const state = await geoPermissionState({
    permissions: { query: () => new Promise(() => {}) },
  });
  assert.equal(state, "unknown");
});

test("trình duyệt hỏi quyền bị treo mà máy đã nhớ thì vẫn lấy vị trí", { timeout: 2000 }, async () => {
  const store = memoryStore();
  rememberGeoOk(store);
  assert.equal(await geoQuietReady({
    permissions: { query: () => new Promise(() => {}) },
  }, store), true);
});

test("bị thu hồi quyền thì xóa nhớ trên máy", () => {
  const store = memoryStore();
  rememberGeoOk(store);
  forgetGeoOk(store);
  assert.equal(geoRemembered(store), false);
  assert.equal(geoDenied(1), true);
  assert.equal(geoDenied(3), false);
});
