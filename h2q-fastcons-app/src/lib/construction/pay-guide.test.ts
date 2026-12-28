import assert from "node:assert/strict";
import { test } from "node:test";
import { OT_BASE_GUIDE, OT_POLICY_GUIDE, PAY_FIELDS, payChecklist, payExplain, payFieldUsed, payMonthHints } from "./pay-guide.ts";

const setup = {
  standardDays: 26,
  mealCap: 1_200_000,
  bhxhFloor: 5_310_000,
  hoursPerDay: 8,
  bhxhWorker: 0.105,
  bhxhCompany: 0.215,
  selfDeduct: 15_500_000,
  dependentDeduct: 6_200_000,
  field1: 150_000,
  field2: 200_000,
  field3: 300_000,
  fieldOnExtra: true,
};

const flat = (key: keyof ReturnType<typeof payExplain>) => payExplain(setup)[key].rows.map((row) => row.join(" ")).join(" ");

test("mỗi mục khó hiểu có giải thích là gì, vì sao, khi nào và ví dụ", () => {
  const all = payExplain(setup);
  for (const key of ["p1", "meal", "field", "p3", "dependents", "camp", "bhxh", "ck08", "ot_policy", "ot_base"] as const) {
    const labels = all[key].rows.map(([label]) => label);
    assert.ok(all[key].title, key);
    assert.ok(labels.includes("Là gì"), key);
    assert.ok(labels.includes("Vì sao"), key);
    assert.ok(labels.includes("Ví dụ"), key);
  }
});

test("giải thích dùng đúng số trong cài đặt lương", () => {
  assert.match(flat("bhxh"), /10,5%/);
  assert.match(flat("bhxh"), /21,5%/);
  assert.match(flat("bhxh"), /840\.000/);
  assert.match(flat("bhxh"), /1\.720\.000/);
  assert.match(flat("ck08"), /08\/CK-TNCN/);
  assert.match(flat("ck08"), /800\.000/);
  assert.match(flat("field"), /150\.000.*200\.000.*300\.000/);
  assert.match(flat("field"), /4\.400\.000/);
  assert.match(flat("ot_base"), /38\.462/);
  assert.match(flat("ot_base"), /48\.077/);
  assert.match(flat("ot_policy"), /230\.769/);
  assert.match(flat("p1"), /7\.692\.308/);
  assert.match(flat("dependents"), /12\.400\.000/);
});

test("mỗi ô lương có tên, đơn vị và câu hướng dẫn", () => {
  for (const item of PAY_FIELDS) {
    assert.ok(item.label, item.id);
    assert.match(item.unit, /đ\/tháng|đ\/ngày|người/, item.id);
    assert.ok(item.hint(setup).length > 20, item.id);
  }
  assert.match(PAY_FIELDS.find((item) => item.id === "meal")!.hint(setup), /1\.200\.000/);
  assert.match(PAY_FIELDS.find((item) => item.id === "p1")!.hint(setup), /26/);
});

test("ô lương chỉ dùng cho đúng loại hợp đồng", () => {
  assert.equal(payFieldUsed("p1", "OFFICIAL"), true);
  assert.equal(payFieldUsed("p1", "PROBATION"), false);
  assert.equal(payFieldUsed("probation_salary", "PROBATION"), true);
  assert.equal(payFieldUsed("probation_salary", "OFFICIAL"), false);
  assert.equal(payFieldUsed("daily_rate", "SEASONAL"), true);
  assert.equal(payFieldUsed("daily_rate", "OFFICIAL"), false);
  assert.equal(payFieldUsed("dependents", "OFFICIAL"), true);
  assert.equal(payFieldUsed("dependents", "SEASONAL"), false);
});

test("danh sách cần điền chỉ ra đúng ô còn thiếu", () => {
  assert.deepEqual(payChecklist({}), ["Chọn khối ở tab Việc.", "Chọn loại hợp đồng ở tab Hợp đồng."]);
  assert.deepEqual(payChecklist({ khoi: "van_phong", contractType: "OFFICIAL" }), ["Điền P1 · Lương cơ bản."]);
  assert.deepEqual(payChecklist({ khoi: "ky_thuat", contractType: "OFFICIAL", p1: 8_000_000 }), ["Khối kỹ thuật không ở camp: chọn mức Lưu động."]);
  assert.deepEqual(payChecklist({ khoi: "ky_thuat", contractType: "OFFICIAL", p1: 8_000_000, camp: true }), []);
  assert.deepEqual(payChecklist({ khoi: "van_phong", contractType: "PROBATION" }), ["Điền Lương thử việc.", "Điền ngày Hết thử việc ở tab Hợp đồng."]);
  assert.deepEqual(payChecklist({ khoi: "cong_nhan", contractType: "SEASONAL" }), ["Điền Đơn giá thời vụ."]);
  assert.deepEqual(payChecklist({ khoi: "quan_tri", contractType: "OFFICIAL", p1: 20_000_000 }), []);
});

test("làm thêm và nền đơn giá có giải thích từng lựa chọn", () => {
  assert.equal(OT_POLICY_GUIDE.length, 4);
  assert.match(OT_POLICY_GUIDE.find((item) => item.id === "STATUTORY")!.hint, /150%/);
  assert.equal(OT_BASE_GUIDE.length, 5);
  for (const item of [...OT_POLICY_GUIDE, ...OT_BASE_GUIDE]) assert.ok(item.hint.length > 10, item.label);
});

test("ô tháng giải thích phép, hiện trường, K, tạm ứng, thưởng, trừ", () => {
  const hints = payMonthHints(setup);
  for (const key of ["leave", "field", "k", "advance", "bonus", "deduct"] as const) assert.ok(hints[key].length > 20, key);
  assert.match(hints.leave, /phép năm|hiếu hỷ/);
  assert.match(hints.k, /P3/);
});
