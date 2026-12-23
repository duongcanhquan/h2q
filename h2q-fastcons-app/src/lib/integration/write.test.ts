import assert from "node:assert/strict";
import { test } from "node:test";
import { integrationFileHref, parseDiaryWrite } from "./write.ts";

test("nhật ký tích hợp cần mã công trình và ngày", () => {
  const missing = parseDiaryWrite({ work_done: "Đổ bê tông" });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.message, /công trình/);

  const badDate = parseDiaryWrite({ project_id: "CT-01", report_date: "22-12-2026", work_done: "Đổ bê tông" });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.match(badDate.message, /ngày/i);
});

test("nhật ký tích hợp nhận việc làm, sự cố và số người", () => {
  const parsed = parseDiaryWrite({
    project_id: "CT-01",
    report_date: "2026-12-22",
    work_done: "Đổ bê tông móng",
    issues: "Mưa chiều",
    next_plan: "Tháo cốp pha",
    manpower: 12,
    weather: "Mưa",
    client_request_id: "javis-1",
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.value.projectId, "CT-01");
  assert.equal(parsed.value.reportDate, "2026-12-22");
  assert.equal(parsed.value.workDone, "Đổ bê tông móng");
  assert.equal(parsed.value.issues, "Mưa chiều");
  assert.equal(parsed.value.nextPlan, "Tháo cốp pha");
  assert.equal(parsed.value.manpower, 12);
  assert.equal(parsed.value.weather, "Mưa");
  assert.equal(parsed.value.clientRequestId, "javis-1");
});

test("ảnh nhật ký mở bằng token tích hợp", () => {
  assert.equal(
    integrationFileHref("https://abc.supabase.co/storage/v1/object/public/site-photos/user/hien-truong/a.jpg"),
    "/api/integration/files?key=user%2Fhien-truong%2Fa.jpg",
  );
  assert.equal(
    integrationFileHref("/api/files?key=user%2Fhien-truong%2Fa.jpg"),
    "/api/integration/files?key=user%2Fhien-truong%2Fa.jpg",
  );
  assert.equal(integrationFileHref("javascript:alert(1)"), "");
});
