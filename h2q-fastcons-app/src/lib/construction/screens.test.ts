import assert from "node:assert/strict";
import { test } from "node:test";
import { projectOnScreen, screenHref } from "./screens.ts";

test("màn đang mở giữ mã công trình khi sang sổ, dự toán và quay lại", () => {
  assert.equal(projectOnScreen("/estimate", "CT-02"), "CT-02");
  assert.equal(projectOnScreen("/manage/CT-02", null), "CT-02");
  assert.equal(projectOnScreen("/project/CT%2002/diary", null), "CT 02");
  assert.equal(projectOnScreen("/overview", null), "");
  assert.equal(screenHref("/manage", "CT-02"), "/manage/CT-02");
  assert.equal(screenHref("/dashboard", "CT-02"), "/dashboard?project=CT-02");
  assert.equal(screenHref("/estimate", "CT-02"), "/manage/CT-02?tab=gia");
  assert.equal(screenHref("/client-quote", "CT-02"), "/manage/CT-02?tab=gia");
  assert.equal(screenHref("/reports", "CT-02"), "/manage/CT-02?tab=bao-cao");
  assert.equal(screenHref("/stock", "CT-02"), "/stock?project=CT-02");
  assert.equal(screenHref("/schedule", "CT-02"), "/schedule?project=CT-02");
  assert.equal(screenHref("/manage", ""), "/manage");
});
