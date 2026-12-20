import assert from "node:assert/strict";
import { test } from "node:test";
import { cardFromScores, repeatPoints } from "./score.ts";

test("ngưỡng ngày tuần tháng và ba lỗi 15 điểm", () => {
  assert.equal(cardFromScores({ day: 25, week: 100, month: 300, fifteenCount: 0 }), "cai_tien");
  assert.equal(cardFromScores({ day: 26, week: 0, month: 0, fifteenCount: 0 }), "vang");
  assert.equal(cardFromScores({ day: 70, week: 0, month: 0, fifteenCount: 0 }), "cam");
  assert.equal(cardFromScores({ day: 71, week: 0, month: 0, fifteenCount: 0 }), "do");
  assert.equal(cardFromScores({ day: 45, week: 0, month: 0, fifteenCount: 3 }), "do");
  assert.equal(cardFromScores({ day: 10, week: 281, month: 0, fifteenCount: 0 }), "cam");
  assert.equal(cardFromScores({ day: 10, week: 10, month: 1501, fifteenCount: 0 }), "do");
  assert.equal(cardFromScores({ day: 10, week: 101, month: 0, fifteenCount: 0 }), "vang");
  assert.equal(cardFromScores({ day: 10, week: 10, month: 541, fifteenCount: 0 }), "cam");
});

test("tái phạm 1,2 rồi 1,5 không lũy tiến", () => {
  assert.equal(repeatPoints(10, 1), 10);
  assert.equal(repeatPoints(10, 2), 12);
  assert.equal(repeatPoints(10, 3), 15);
  assert.equal(repeatPoints(10, 4), 15);
  assert.equal(repeatPoints(7, 2), 8.4);
});
