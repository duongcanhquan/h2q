import assert from "node:assert/strict";
import { test } from "node:test";
import { loadPaySetup } from "./pay.ts";

test("cài đặt lương đọc một lần rồi dùng lại trong cùng phiên máy chủ", async () => {
  let calls = 0;
  const supabase = {
    from() {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        maybeSingle: async () => {
          calls += 1;
          return { data: { id: "default", standard_days: 26, hours_per_day: 8 }, error: null };
        },
      };
    },
  };
  const first = await loadPaySetup(supabase as never);
  const second = await loadPaySetup(supabase as never);
  assert.equal(first.standardDays, 26);
  assert.equal(second.standardDays, 26);
  assert.equal(calls, 1);
});
