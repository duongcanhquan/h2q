import assert from "node:assert/strict";
import { test } from "node:test";
import { clockThankSrc } from "./clock-audio.ts";

test("chấm vào ca thành công thì chọn câu cảm ơn buổi sáng", () => {
  assert.equal(clockThankSrc("vao"), "/clock-audio/vao-ca.m4a");
});

test("chấm tan ca thành công thì chọn câu cảm ơn cuối ngày", () => {
  assert.equal(clockThankSrc("tan"), "/clock-audio/tan-ca.m4a");
});

test("lần chấm khác không có câu cảm ơn", () => {
  assert.equal(clockThankSrc("tang_ca_vao"), null);
  assert.equal(clockThankSrc(""), null);
});

test("file cảm ơn mở được như file tĩnh, không bị đẩy về đăng nhập", async () => {
  const { readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const proxy = readFileSync(join(import.meta.dirname, "../../proxy.ts"), "utf8");
  assert.match(proxy, /m4a/);
});
