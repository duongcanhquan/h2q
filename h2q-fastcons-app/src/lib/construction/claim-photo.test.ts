import assert from "node:assert/strict";
import { test } from "node:test";
import { claimPhotoHref, claimPhotoOk, claimPhotoShown, claimPhotoUrls, dayOtTaken, pastClaimDay, todayOtPending } from "./claim-photo.ts";

test("ngày trước hôm nay mới hỏi ảnh minh chứng", () => {
  assert.equal(pastClaimDay("2026-12-26", "2026-12-27"), true);
  assert.equal(pastClaimDay("2026-12-27", "2026-12-27"), false);
  assert.equal(pastClaimDay("2026-12-28", "2026-12-27"), false);
});

test("ảnh yêu cầu giữ tối đa hai đường dẫn", () => {
  assert.deepEqual(claimPhotoUrls([
    " /api/files?key=user%2Fcham-cong%2Fa.jpg ",
    "",
    "/api/files?key=user%2Fcham-cong%2Fb.jpg",
    "/api/files?key=user%2Fcham-cong%2Fc.jpg",
  ]), [
    "/api/files?key=user%2Fcham-cong%2Fa.jpg",
    "/api/files?key=user%2Fcham-cong%2Fb.jpg",
  ]);
  assert.deepEqual(claimPhotoUrls(null), []);
});

test("ảnh yêu cầu chỉ nhận file chấm công của hệ thống", () => {
  const previous = process.env.R2_PUBLIC_URL;
  process.env.R2_PUBLIC_URL = "https://files.h2q.test";
  try {
    assert.equal(claimPhotoOk("/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.jpg"), true);
    assert.equal(claimPhotoOk("/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.jpg", "user"), true);
    assert.equal(claimPhotoOk("/api/files?key=other%2Fcham-cong%2F2026-12-27%2Fa.jpg", "user"), false);
    assert.equal(claimPhotoOk("/api/files?key=%"), false);
    assert.equal(claimPhotoOk("https://files.h2q.test/user/cham-cong/2026-12-27/a.jpg"), true);
    assert.equal(claimPhotoOk("https://cdn.example/user/cham-cong/2026-12-27/a.jpg"), false);
    assert.equal(claimPhotoOk("https://evil.example/cham-cong/track.gif"), false);
    assert.equal(claimPhotoOk("https://evil.example/a.jpg?/cham-cong/"), false);
    assert.equal(claimPhotoOk("https://evil.example/a.jpg"), false);
    assert.equal(claimPhotoOk("/api/files?key=user%2Fhien-truong%2Fa.jpg"), false);
    assert.equal(claimPhotoOk("/api/files?key=user%2Fcham-cong%2F..%2Fhien-truong%2Fa.jpg"), false);
    assert.equal(claimPhotoOk("/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.svg"), false);
    assert.equal(claimPhotoOk("/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.gif"), false);
    assert.deepEqual(claimPhotoUrls([
      "/api/files?key=user%2Fcham-cong%2Fa.jpg",
      "https://evil.example/cham-cong/track.gif",
      "/api/files?key=user%2Fcham-cong%2Fb.jpg",
    ]), [
      "/api/files?key=user%2Fcham-cong%2Fa.jpg",
      "/api/files?key=user%2Fcham-cong%2Fb.jpg",
    ]);
  } finally {
    if (previous === undefined) delete process.env.R2_PUBLIC_URL;
    else process.env.R2_PUBLIC_URL = previous;
  }
});

test("ảnh R2 vẫn hiện trên trình duyệt khi không có biến máy chủ", () => {
  const previous = process.env.R2_PUBLIC_URL;
  delete process.env.R2_PUBLIC_URL;
  try {
    assert.equal(claimPhotoOk("https://files.h2q.test/user/cham-cong/2026-12-27/a.jpg"), false);
    assert.equal(claimPhotoShown("https://files.h2q.test/user/cham-cong/2026-12-27/a.jpg"), true);
    assert.equal(claimPhotoShown("/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.jpg"), true);
    assert.equal(claimPhotoShown("https://evil.example/a.jpg"), false);
    assert.equal(claimPhotoShown("https://files.h2q.test/user/cham-cong/2026-12-27/a.svg"), false);
    assert.equal(claimPhotoHref("https://files.h2q.test/user/cham-cong/2026-12-27/a.jpg"), "/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.jpg");
    assert.equal(claimPhotoHref("https://evil.example/user/cham-cong/2026-12-27/a.jpg"), "/api/files?key=user%2Fcham-cong%2F2026-12-27%2Fa.jpg");
    assert.equal(claimPhotoHref("https://evil.example/a.jpg"), "");
  } finally {
    if (previous === undefined) delete process.env.R2_PUBLIC_URL;
    else process.env.R2_PUBLIC_URL = previous;
  }
});

test("hôm nay đã gửi làm thêm thì báo chờ duyệt", () => {
  assert.equal(todayOtPending([
    { work_date: "2026-12-27", kind: "lam_them", status: "cho" },
  ], "2026-12-27"), true);
  assert.equal(todayOtPending([
    { work_date: "2026-12-27", kind: "lam_them", status: "khong" },
  ], "2026-12-27"), false);
  assert.equal(todayOtPending([
    { work_date: "2026-12-26", kind: "lam_them", status: "cho" },
  ], "2026-12-27"), false);
});

test("ngày đã nhận làm thêm thì không gửi thêm", () => {
  assert.equal(dayOtTaken([
    { work_date: "2026-12-27", kind: "lam_them", status: "nhan" },
  ], "2026-12-27"), true);
  assert.equal(dayOtTaken([
    { work_date: "2026-12-27", kind: "lam_them", status: "cho" },
  ], "2026-12-27"), true);
  assert.equal(dayOtTaken([
    { work_date: "2026-12-27", kind: "lam_them", status: "khong" },
  ], "2026-12-27"), false);
  assert.equal(dayOtTaken([
    { work_date: "2026-12-26", kind: "lam_them", status: "nhan" },
  ], "2026-12-27"), false);
});
