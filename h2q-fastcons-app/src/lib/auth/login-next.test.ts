import assert from "node:assert/strict";
import { test } from "node:test";
import { afterLoginPath } from "./login-next.ts";

test("đăng nhập xong thì vào chấm công", () => {
  assert.equal(afterLoginPath(), "/attendance");
});

test("đăng nhập xong không mở màn Tổng", () => {
  assert.equal(afterLoginPath() === "/overview", false);
});
