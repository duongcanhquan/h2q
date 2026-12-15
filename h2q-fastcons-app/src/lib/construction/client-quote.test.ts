import assert from "node:assert/strict";
import { test } from "node:test";
import { lineMoney, quoteBuckets, quoteRollup, type QuoteLine } from "./client-quote.ts";

test("dòng báo giá tách vật liệu và nhân công", () => {
  assert.deepEqual(lineMoney({ qty: 95, materialRate: 10000, laborRate: 5000 }), { material: 950000, labor: 475000, total: 1425000 });
});

test("tổng hợp gom theo hạng mục và làm tròn nghìn", () => {
  const lines: QuoteLine[] = [
    { id: "g", kind: "group", stt: "I", description: "Công tác tạm", spec: "", unit: "", qty: 0, materialRate: 0, laborRate: 0 },
    { id: "a", kind: "item", stt: "1.1", description: "Vệ sinh", spec: "", unit: "lot", qty: 1, materialRate: 1000, laborRate: 500 },
    { id: "b", kind: "area", stt: "1", description: "Nhà bảo vệ", spec: "", unit: "", qty: 0, materialRate: 0, laborRate: 0 },
    { id: "c", kind: "item", stt: "1.1", description: "Sơn", spec: "Nippon", unit: "m2", qty: 2, materialRate: 300, laborRate: 200 },
  ];
  const buckets = quoteBuckets(lines);
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].amount, 1500);
  assert.equal(buckets[1].name, "Nhà bảo vệ");
  assert.equal(buckets[1].amount, 1000);
  const roll = quoteRollup(2500, { design: 100, transport: 0, customs: 0, insuranceIncluded: true, insurance: 999, contingency: 0, profit: 0, vatPercent: 10 });
  assert.equal(roll.vat, 250);
  assert.equal(roll.grand, 3000);
});
