import assert from "node:assert/strict";
import { test } from "node:test";
import { childrenToAttach, compareTaskCode, ganttArrow, ganttCalendar, ganttDays, inclusiveDays, orderGanttTasks } from "./schedule-gantt.ts";

test("số ngày tính cả ngày đầu và ngày cuối", () => {
  assert.equal(inclusiveDays("2027-01-04", "2027-01-08"), 5);
  assert.equal(inclusiveDays("2027-01-04", "2027-01-04"), 1);
  assert.equal(inclusiveDays("2027-01-04", null), null);
});

test("mã 2.1 đứng dưới 2, HM-10 đứng sau HM-2", () => {
  assert.ok(compareTaskCode("2", "2.1") < 0);
  assert.ok(compareTaskCode("HM-2", "HM-10") < 0);
  const rows = orderGanttTasks([
    { id: "b", code: "2.1", subject: "Con", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-08", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
    { id: "a", code: "2", subject: "Cha", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-25", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
  ]);
  assert.deepEqual(rows.map((row) => row.code), ["2", "2.1"]);
  assert.equal(rows[1].parentId, "a");
  assert.equal(rows[1].depth, 1);
  assert.equal(rows[0].visualGroup, true);
});

test("đủ ngày mới có mũi tên, thiếu bắt đầu thì chưa đủ ngày", () => {
  const late = ganttArrow({ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: "2026-12-01", plannedEnd: "2026-12-01", actualStart: null, actualEnd: null, delayReason: "Mưa", recoveryNote: null }, "2026-12-14");
  assert.equal(late.color, "#DC2626");
  const missing = ganttArrow({ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: null, plannedEnd: "2026-12-01", actualStart: null, actualEnd: null, delayReason: "Mưa", recoveryNote: null }, "2026-12-14");
  assert.equal(missing.incomplete, true);
  assert.equal(missing.color, null);
});

test("lịch lấy từ ngày sớm nhất tới muộn nhất, cộng một ngày mỗi phía", () => {
  const days = ganttDays([{ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-06", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null }], "2026-12-31");
  assert.equal(days[0], "2027-01-03");
  assert.equal(days.at(-1), "2027-01-07");
});

test("năm bốn chữ số vẫn ra ngày lịch đúng", () => {
  const days = ganttDays([{ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: "0202-01-04", plannedEnd: "0202-01-06", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null }], "2026-12-31");
  assert.equal(days[0], "0202-01-03");
  assert.equal(days.at(-1), "0202-01-07");
});

test("gắn cha chỉ lấy mã con trực tiếp, không kéo 2.1.1 sang 2", () => {
  const rows = [
    { id: "a", code: "2", subject: "Cha", parentId: null, isGroup: false, plannedStart: null, plannedEnd: null, actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
    { id: "b", code: "2.1", subject: "Con", parentId: null, isGroup: false, plannedStart: null, plannedEnd: null, actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
    { id: "c", code: "2.1.1", subject: "Cháu", parentId: null, isGroup: false, plannedStart: null, plannedEnd: null, actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
    { id: "d", code: "2.2", subject: "Con mới", parentId: "a", isGroup: false, plannedStart: null, plannedEnd: null, actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
  ];
  assert.deepEqual(childrenToAttach("a", rows).map((row) => row.code), ["2.1"]);
});

test("ngày lệch quá xa thì bỏ lịch và nêu mã hạng mục", () => {
  const pack = ganttCalendar([{ id: "1", code: "HM-01", subject: "A", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2207-01-04", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null }], "2026-12-31");
  assert.ok(pack.days.length <= 800);
  assert.deepEqual(pack.overflow, ["HM-01"]);
});
