import assert from "node:assert/strict";
import { test } from "node:test";
import { confirmTone, swapPending } from "./confirm.ts";

test("câu hỏi lưu giữ tông cam, câu hỏi xóa hoặc bỏ giữ tông đỏ", () => {
  assert.equal(confirmTone("Lưu thay đổi người này?"), "ask");
  assert.equal(confirmTone("Chốt tháng 2026-12?"), "ask");
  assert.equal(confirmTone("Xóa tài khoản a@h2q.com.vn? Hồ sơ nhân sự vẫn giữ."), "danger");
  assert.equal(confirmTone("Bỏ hạng mục Đổ bê tông?"), "danger");
  assert.equal(confirmTone("Hủy báo giá này?"), "danger");
  assert.equal(confirmTone("Ngày này đã sửa tay. Đè giờ?"), "danger");
  assert.equal(confirmTone("Kết luận gói này không làm? Sau đó không gửi kiểm tra và không lập giá nữa."), "danger");
});

test("hỏi xác nhận mới thì câu hỏi cũ bị hủy, không treo", async () => {
  let first: boolean | null = null;
  const pending = { resolve: (ok: boolean) => { first = ok; } };
  const next = { resolve: () => undefined };
  const kept = swapPending(pending, next);
  assert.equal(kept, next);
  assert.equal(first, false);
  let second: boolean | null = null;
  const open = { resolve: (ok: boolean) => { second = ok; } };
  const cleared = swapPending(open, null);
  assert.equal(cleared, null);
  assert.equal(second, false);
});
