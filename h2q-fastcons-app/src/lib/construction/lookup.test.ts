import assert from "node:assert/strict";
import { test } from "node:test";
import { canCreateLookup, lookupHits } from "./lookup.ts";

test("gõ tên thì ra người có sẵn, chỉ tạo mới khi không thấy", () => {
  const options = [
    { id: "1", label: "Meiko", hint: "khách" },
    { id: "2", label: "Anpha" },
  ];
  assert.deepEqual(lookupHits(options, "mei").map((row) => row.id), ["1"]);
  assert.equal(canCreateLookup(options, "mei"), false);
  assert.equal(canCreateLookup(options, "zzz"), true);
  assert.equal(canCreateLookup(options, "  "), false);
});
