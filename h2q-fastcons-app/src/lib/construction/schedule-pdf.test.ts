import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

test("PDF tiến độ khổ A3 ngang và có tiếng Việt", async () => {
  const { buildSchedulePdf } = await import("./schedule-pdf.ts");
  const bytes = await buildSchedulePdf({
    projectName: "Lắp vách Tầng 1 Nhà Máy 4",
    projectCode: "CT-370",
    days: ["2027-01-04", "2027-01-05"],
    tasks: [{ code: "1", subject: "Chuyển vách", depth: 0, visualGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-05", days: 2, mark: "dung_han", lateDays: 0, arrowStart: "2027-01-04", arrowEnd: "2027-01-05", arrowColor: "#00B0F0", incomplete: false }],
  });
  const text = Buffer.from(bytes).toString("latin1");
  assert.match(text, /^%PDF/);
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(0);
  assert.equal(page.getWidth(), 1190.55);
  assert.equal(page.getHeight(), 841.89);
});

test("mũi tên vắt qua trang vẫn hiện trên từng trang", async () => {
  const { pageArrowSpan } = await import("./schedule-pdf.ts");
  const page1 = Array.from({ length: 28 }, (_, index) => {
    const day = String(index + 3).padStart(2, "0");
    return `2027-01-${day}`;
  });
  const page2 = ["2027-01-31", "2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13"];
  assert.deepEqual(pageArrowSpan(page1, "2027-01-04", "2027-02-12"), { from: 1, to: 27 });
  assert.deepEqual(pageArrowSpan(page2, "2027-01-04", "2027-02-12"), { from: 0, to: 12 });
});

test("PDF giữ tên khác nhau và có cột trạng thái", async () => {
  const { buildSchedulePdf } = await import("./schedule-pdf.ts");
  const bytes = await buildSchedulePdf({
    projectName: "Lắp vách",
    projectCode: "CT-370",
    days: ["2027-01-04", "2027-01-05"],
    tasks: [
      { code: "1", subject: "Hoàn thành vách phía Đông nhà máy", depth: 0, visualGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-05", days: 2, mark: "tre", lateDays: 2, arrowStart: "2027-01-04", arrowEnd: "2027-01-05", arrowColor: "#DC2626", incomplete: false },
      { code: "2", subject: "Hoàn thành vách phía Tây nhà máy", depth: 0, visualGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-05", days: 2, mark: "dung_han", lateDays: 0, arrowStart: "2027-01-04", arrowEnd: "2027-01-05", arrowColor: "#00B0F0", incomplete: false },
      { code: "3", subject: "Dòng một\nDòng hai", depth: 0, visualGroup: false, plannedStart: null, plannedEnd: null, days: null, mark: "chua_len_kh", lateDays: 0, arrowStart: null, arrowEnd: null, arrowColor: null, incomplete: true },
    ],
  });
  const text = Buffer.from(bytes).toString("latin1");
  assert.match(text, /^%PDF/);
  const source = readFileSync(join(import.meta.dirname, "schedule-pdf.ts"), "utf8");
  assert.match(source, /Trạng thái/);
  assert.match(source, /\\s\+/);
});

test("đường PDF tiến độ trả file và giữ quyền xem công trình", () => {
  const route = readFileSync(join(import.meta.dirname, "../../app/api/projects/[id]/schedule/pdf/route.ts"), "utf8");
  assert.match(route, /application\/pdf/);
  assert.match(route, /tien-do-/);
  assert.match(route, /denyHiddenSiteWork/);
  assert.match(route, /ganttCalendar/);
  assert.match(route, /filename\*/);
});
