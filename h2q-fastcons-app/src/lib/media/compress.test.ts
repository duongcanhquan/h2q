import assert from "node:assert/strict";
import { test } from "node:test";
import { isVideoName, uploadKind } from "./kinds.ts";

test("nhận diện video theo đuôi tệp", () => {
  assert.equal(isVideoName("https://cdn.example/a/clip.mp4"), true);
  assert.equal(isVideoName("clip.webm?token=1"), true);
  assert.equal(isVideoName("anh.jpg"), false);
});

test("hồ sơ chỉ nhận ảnh, video, pdf và excel", () => {
  assert.equal(uploadKind("a.jpg", "image/jpeg"), "image");
  assert.equal(uploadKind("clip.mp4", ""), "video");
  assert.equal(uploadKind("bao-gia.pdf", "application/pdf"), "pdf");
  assert.equal(uploadKind("khoi-luong.xlsx", "application/octet-stream"), "sheet");
  assert.equal(uploadKind("ghi-chu.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), "");
});
