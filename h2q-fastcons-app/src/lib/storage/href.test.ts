import assert from "node:assert/strict";
import { test } from "node:test";
import { fileOpenHref, safeHttpUrl } from "./href.ts";

test("chỉ nhận liên kết http hoặc https", () => {
  assert.equal(safeHttpUrl("https://files.example/a.pdf"), "https://files.example/a.pdf");
  assert.equal(safeHttpUrl("javascript:alert(1)"), "");
  assert.equal(safeHttpUrl("data:text/html,hi"), "");
  assert.equal(safeHttpUrl(""), "");
});

test("ảnh kho site-photos mở qua đường đã đăng nhập", () => {
  assert.equal(
    fileOpenHref("https://abc.supabase.co/storage/v1/object/public/site-photos/user/hien-truong/a.jpg"),
    "/api/files?key=user%2Fhien-truong%2Fa.jpg",
  );
  assert.equal(fileOpenHref("javascript:alert(1)"), "");
});
