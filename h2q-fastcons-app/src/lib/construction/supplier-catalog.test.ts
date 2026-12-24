import assert from "node:assert/strict";
import { test } from "node:test";
import { areaMatch, foldSearch, rankOffers, SEED_GROUPS } from "./supplier-catalog.ts";

test("gõ không dấu vẫn khớp hạng mục", () => {
  assert.equal(foldSearch("Sắt thép").includes(foldSearch("sat thep")), true);
  assert.equal(foldSearch("Máy hàn"), "may han");
});

test("khu vực khớp địa chỉ công trình khi chữ nằm trong nhau", () => {
  assert.equal(areaMatch("Bắc Ninh", ["KCN Yên Phong, Bắc Ninh"]), true);
  assert.equal(areaMatch("Đồng Nai", ["Bắc Ninh"]), false);
  assert.equal(areaMatch("", ["Bắc Ninh"]), false);
});

test("nhà đã tick khách đứng trước nhà chỉ cùng khu vực, giá thấp trước", () => {
  const ranked = rankOffers([
    { supplierName: "Nhà B", itemName: "Thép phi 16", price: 15000, assigned: false, areaHit: true, deal: "ban" },
    { supplierName: "Nhà A", itemName: "Thép phi 16", price: 16200, assigned: true, areaHit: false, deal: "ban" },
    { supplierName: "Nhà C", itemName: "Thép phi 16", price: 14800, assigned: true, areaHit: true, deal: "ban" },
  ], { showRates: true, deal: "ban" });
  assert.deepEqual(ranked.map((row) => row.supplierName), ["Nhà C", "Nhà A", "Nhà B"]);
});

test("máy bán và máy thuê không trộn khi xếp giá", () => {
  const ranked = rankOffers([
    { supplierName: "Thuê rẻ", itemName: "Máy hàn", price: 300000, assigned: true, areaHit: false, deal: "thue" },
    { supplierName: "Bán đắt", itemName: "Máy hàn", price: 8000000, assigned: true, areaHit: false, deal: "ban" },
  ], { showRates: true, deal: "thue" });
  assert.deepEqual(ranked.map((row) => row.supplierName), ["Thuê rẻ"]);
});

test("không có quyền báo giá thì xếp theo tên, không theo giá", () => {
  const ranked = rankOffers([
    { supplierName: "Nhà B", itemName: "Xi măng", price: 1, assigned: true, areaHit: false, deal: "ban" },
    { supplierName: "Nhà A", itemName: "Xi măng", price: 9, assigned: true, areaHit: false, deal: "ban" },
  ], { showRates: false, deal: "ban" });
  assert.deepEqual(ranked.map((row) => row.supplierName), ["Nhà A", "Nhà B"]);
});

test("hạng mục sẵn có vật liệu và máy móc", () => {
  assert.equal(SEED_GROUPS.some((row) => row.kind === "vat_lieu" && row.name === "Sắt thép"), true);
  assert.equal(SEED_GROUPS.some((row) => row.kind === "may_moc" && row.name === "Máy hàn"), true);
});
