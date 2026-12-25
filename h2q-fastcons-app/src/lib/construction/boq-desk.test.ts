import assert from "node:assert/strict";
import { test } from "node:test";
import {
  boqDraftsFromQuote,
  copyQuoteReady,
  deskIsDirty,
  findingCaption,
  findingForBoq,
  keepDeskDrafts,
  linesForArea,
  matchFinding,
  quoteLineGaps,
  seedDeskLines,
} from "./boq-desk.ts";

test("nhãn vấn đề gồm khu vực, tên và số ảnh", () => {
  assert.equal(findingCaption("Tầng 1", "Nứt tường", 3), "Nứt tường · Tầng 1 · 3 ảnh");
  assert.equal(findingCaption("", "Thấm sàn", 0), "Thấm sàn · 0 ảnh");
});

test("dòng thiếu đơn vị hoặc đơn giá thì báo chỗ trống", () => {
  assert.deepEqual(quoteLineGaps([
    { description: "Tô tường", unit: "m2", qty: "18", rate: "185000" },
    { description: "Chống thấm", unit: "", qty: "12", rate: "" },
  ]), ["Chống thấm chưa có đơn vị", "Chống thấm chưa có đơn giá"]);
});

test("lọc dòng theo khu vực của vấn đề gắn với dòng", () => {
  const findings = [
    { id: "f1", areaId: "a1" },
    { id: "f2", areaId: "a2" },
  ];
  const lines = [
    { findingId: "f1", description: "Tô" },
    { findingId: "f2", description: "Mái" },
    { findingId: "", description: "Tạm" },
  ];
  assert.deepEqual(linesForArea(lines, findings, "a1").map((line) => line.description), ["Tô", "Tạm"]);
  assert.equal(linesForArea(lines, findings, "").length, 3);
});

test("lấy từ khảo sát giữ dòng đang sửa và chỉ thêm vấn đề còn thiếu", () => {
  const seeded = seedDeskLines(
    [{ id: "b", title: "Tường" }, { id: "a", title: "Móng" }],
    [{ findingId: "a", description: "Đổ móng", unit: "m3", qty: "4", rate: "900000" }],
  );
  assert.equal(seeded.length, 2);
  assert.equal(seeded[0].qty, "4");
  assert.equal(seeded[1].description, "Tường");
  assert.equal(seeded[1].qty, "1");
});

test("triển khai chép khối lượng đơn vị đơn giá sang dự toán, mã không trùng", () => {
  const rows = boqDraftsFromQuote([
    { code: "", description: "Tô tường", unit: "m2", qty: 18, rate: 185000, findingId: "f1" },
    { code: "HM-01", description: "Sơn", unit: "m2", qty: 18, rate: 45000, findingId: "f1" },
    { code: "HM-01", description: "Sơn lại", unit: "m2", qty: 2, rate: 45000, findingId: "" },
  ]);
  assert.equal(rows[0].code, "HM-01");
  assert.equal(rows[1].code, "HM-01-2");
  assert.equal(rows[2].code, "HM-01-3");
  assert.equal(rows[0].planned_qty, 18);
  assert.equal(rows[0].rate, 185000);
  assert.equal(rows[0].findingId, "f1");
});

test("bàn báo giá biết khi số đang gõ khác số đã lưu", () => {
  const saved = [{ code: "01", description: "Tô", unit: "m2", qty: "18", rate: "1", findingId: "f1" }];
  assert.equal(deskIsDirty(saved, saved, "ghi chú", "ghi chú"), false);
  assert.equal(deskIsDirty([{ ...saved[0], qty: "20" }], saved, "ghi chú", "ghi chú"), true);
  assert.equal(deskIsDirty(saved, saved, "mới", "ghi chú"), true);
});

test("dòng dự toán khớp vấn đề khi tên việc chứa tên vấn đề", () => {
  const findings = [
    { id: "f1", title: "Nứt tường", areaId: "a1" },
    { id: "f2", title: "Thấm sàn", areaId: "a1" },
  ];
  assert.equal(matchFinding("Tầng 1 — Nứt tường", findings)?.id, "f1");
  assert.equal(matchFinding("Việc khác", findings), null);
});

test("chỉ chép báo giá sang dự toán sau khi triển khai", () => {
  assert.equal(copyQuoteReady("da_bao_gia"), false);
  assert.equal(copyQuoteReady("trien_khai"), true);
});

test("lưu một dòng BOQ giữ số đang gõ ở dòng khác", () => {
  const previous = [
    { name: "a", unit: "m2", planned_qty: 18, rate: 1 },
    { name: "b", unit: "m2", planned_qty: 4, rate: 2 },
  ];
  const drafts = {
    a: { unit: "m2", planned_qty: "20", rate: "1" },
    b: { unit: "m2", planned_qty: "9", rate: "2" },
  };
  const kept = keepDeskDrafts(
    [
      { name: "a", unit: "m2", planned_qty: 20, rate: 1 },
      { name: "b", unit: "m2", planned_qty: 4, rate: 2 },
    ],
    previous,
    drafts,
  );
  assert.equal(kept.a.planned_qty, "20");
  assert.equal(kept.b.planned_qty, "9");
});

test("sổ công trình mở khảo sát theo mã vấn đề đã chép", () => {
  const findings = [
    { id: "f1", title: "Nứt tường", areaId: "a1" },
    { id: "f2", title: "Thấm sàn", areaId: "a1" },
  ];
  assert.equal(findingForBoq({ finding_id: "f2", description: "Việc khác" }, "HM", findings)?.id, "f2");
  assert.equal(findingForBoq({ description: "Tầng 1 — Nứt tường" }, "", findings)?.id, "f1");
});
