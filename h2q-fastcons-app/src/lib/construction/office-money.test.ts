import assert from "node:assert/strict";
import { test } from "node:test";
import { hideMoneyFields } from "./office-money.ts";

test("người không được xem đơn giá thì không nhận số tiền", () => {
  const hidden = hideMoneyFields(
    { code: "BT", rate: 120000, planned_amount: 360000, qty: 3 },
    ["rate", "planned_amount"],
    false,
  );
  assert.equal(hidden.code, "BT");
  assert.equal(hidden.qty, 3);
  assert.equal(hidden.rate, 0);
  assert.equal(hidden.planned_amount, 0);
});

test("người báo giá vẫn thấy đơn giá", () => {
  const shown = hideMoneyFields({ rate: 120000, planned_amount: 360000 }, ["rate", "planned_amount"], true);
  assert.equal(shown.rate, 120000);
  assert.equal(shown.planned_amount, 360000);
});
