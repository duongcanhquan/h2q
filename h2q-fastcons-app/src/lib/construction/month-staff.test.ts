import assert from "node:assert/strict";
import { test } from "node:test";
import { shiftCredit } from "./staff-clock.ts";
import { approvedOtHours, claimHours, extraDayUnits, fillMonthDays, legacyOtClaims, monthEnd, nightMinutes, paidLeaveOf, splitPayDays, staffDaysOf, staffMonthSummary, sundayKind } from "./month-staff.ts";

test("bấm vào một người thì lấy đúng các ngày tự chấm của người đó, ngày mới trước", () => {
  const rows = [
    { group: "nhan_vien" as const, worker_id: "a", work_date: "2026-12-26" },
    { group: "cong_nhan" as const, worker_id: "a", work_date: "2026-12-28" },
    { group: "nhan_vien" as const, worker_id: "b", work_date: "2026-12-28" },
    { group: "nhan_vien" as const, worker_id: "a", work_date: "2026-12-28" },
  ];
  assert.deepEqual(staffDaysOf(rows, "a").map((row) => row.work_date), ["2026-12-28", "2026-12-26"]);
  assert.deepEqual(staffDaysOf(rows, ""), []);
});

test("văn phòng thứ 7 vào trước 11:30 tan đến 11:30 là nửa công", () => {
  assert.equal(shiftCredit({ start: "07:30", end: "11:30", date: "2026-12-26", khoi: "van_phong" }), "Nửa ngày");
  assert.equal(shiftCredit({ start: "11:30", end: "16:30", date: "2026-12-26", khoi: "van_phong" }), "Vắng");
});

test("kỹ thuật thứ 7 đủ giờ như ngày thường", () => {
  assert.equal(shiftCredit({ start: "07:30", end: "16:30", date: "2026-12-26", khoi: "ky_thuat" }), "Có mặt");
});

test("làm thêm chưa duyệt không vào giờ tổng kết", () => {
  assert.equal(approvedOtHours([
    { status: "cho", hours: 2 },
    { status: "nhan", hours: 1.5 },
    { status: "khong", hours: 3 },
  ]), 1.5);
});

test("chủ nhật có nghỉ bù là công thường, không nghỉ bù và vượt chuẩn là ngày làm thêm", () => {
  assert.equal(sundayKind({ worked: true, restMarked: true, overStandard: true }), "thuong");
  assert.equal(sundayKind({ worked: true, restMarked: false, overStandard: true }), "them");
  assert.equal(sundayKind({ worked: true, restMarked: false, overStandard: false }), "thuong");
});

test("tổng kết một dòng một người kể cả người chưa chấm", () => {
  const rows = staffMonthSummary({
    people: [
      { id: "a", name: "An", khoi: "van_phong" },
      { id: "b", name: "Binh", khoi: "" },
    ],
    days: [
      { workerId: "a", date: "2026-12-26", status: "Nửa ngày", sunday: false, saturday: true },
    ],
    claims: [{ workerId: "a", status: "cho", hours: 2 }],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.halfDays, 1);
  assert.equal(rows[0]?.saturday, 1);
  assert.equal(rows[0]?.pendingHours, 2);
  assert.equal(rows[1]?.workDays, 0);
  assert.equal(rows[1]?.missingKhoi, true);
  assert.equal(rows[0]?.extraDays, 0);
  assert.equal(rows[0]?.missingDays, 0);
});

test("khối quản trị không bị nhắc thiếu khối và không tính thiếu chấm", () => {
  const rows = staffMonthSummary({
    people: [{ id: "a", name: "An", khoi: "quan_tri" }],
    days: [{ workerId: "a", date: "2026-12-26", status: "Vắng", sunday: false, saturday: true, missing: true }],
    claims: [],
  });
  assert.equal(rows[0]?.missingKhoi, false);
  assert.equal(rows[0]?.missingDays, 0);
});

test("cuối tháng lấy đúng ngày cuối, không lấy ngày 31", () => {
  assert.equal(monthEnd("2026-02"), "2026-02-28");
  assert.equal(monthEnd("2026-12"), "2026-12-31");
  assert.equal(monthEnd("2024-02"), "2024-02-29");
});

test("ngày lễ làm thêm không cộng đôi vào ngày vượt chuẩn", () => {
  const days = Array.from({ length: 27 }, (_, index) => ({
    workerId: "a",
    date: `2026-12-${String(index + 1).padStart(2, "0")}`,
    status: "Có mặt",
    sunday: false,
    saturday: false,
  }));
  const rows = staffMonthSummary({
    people: [{ id: "a", name: "An", khoi: "ky_thuat" }],
    days,
    claims: [],
    holidays: ["2026-12-25"],
    standardDays: 26,
  });
  assert.equal(rows[0]?.workDays, 27);
  assert.equal(rows[0]?.extraDays, 1);
});

test("tách công thường và ngày làm thêm để lương không trả đôi", () => {
  assert.deepEqual(splitPayDays({ workDays: 27, extraWeekend: 2, extraHoliday: 0, standardDays: 26 }), {
    workDays: 25,
    extraDaysNormal: 0,
    extraDaysWeekend: 2,
    extraDaysHoliday: 0,
  });
  assert.deepEqual(splitPayDays({ workDays: 27, extraWeekend: 0, extraHoliday: 1, standardDays: 26 }), {
    workDays: 26,
    extraDaysNormal: 0,
    extraDaysWeekend: 0,
    extraDaysHoliday: 1,
  });
});

test("tổng kết chủ nhật trùng lễ chỉ cộng một ngày làm thêm", () => {
  const rows = staffMonthSummary({
    people: [{ id: "a", name: "An", khoi: "ky_thuat" }],
    days: Array.from({ length: 27 }, (_, index) => ({
      workerId: "a",
      date: `2026-12-${String(index + 1).padStart(2, "0")}`,
      status: "Có mặt",
      sunday: index + 1 === 27,
      saturday: false,
    })),
    claims: [],
    holidays: ["2026-12-27"],
    standardDays: 26,
  });
  assert.equal(rows[0]?.extraDays, 1);
});

test("chủ nhật trùng lễ chỉ tính một ngày làm thêm lễ", () => {
  const extra = extraDayUnits(
    [{ date: "2026-12-27", status: "Có mặt", sunday: true }],
    { holidays: ["2026-12-27"], restSundays: [], workDays: 27, standard: 26 },
  );
  assert.equal(extra.extraHoliday, 1);
  assert.equal(extra.extraWeekend, 0);
});

test("nửa ngày chủ nhật vượt chuẩn chỉ tính nửa ngày làm thêm", () => {
  const extra = extraDayUnits(
    [{ date: "2026-12-27", status: "Nửa ngày", sunday: true }],
    { holidays: [], restSundays: [], workDays: 26.5, standard: 26 },
  );
  assert.equal(extra.extraWeekend, 0.5);
});

test("phép đã lưu bằng 0 không bị thay bằng ngày lễ", () => {
  assert.equal(paidLeaveOf(0, 2), 0);
  assert.equal(paidLeaveOf(null, 2), 2);
});

test("làm thêm qua đêm vẫn ra giờ và giờ đêm", () => {
  assert.equal(claimHours("22:00", "02:00"), 4);
  assert.equal(nightMinutes("22:00", "02:00"), 240);
});

test("tăng ca cũ thành yêu cầu chờ duyệt", () => {
  const rows = legacyOtClaims([
    { workerId: "a", date: "2026-12-24", kind: "tang_ca_vao", at: "17:30", projectId: "p1" },
    { workerId: "a", date: "2026-12-24", kind: "tang_ca_ra", at: "19:00", projectId: "p1" },
    { workerId: "b", date: "2026-12-24", kind: "tang_ca_vao", at: "18:00", projectId: "p1" },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.workerId, "a");
  assert.equal(rows[0]?.hours, 1.5);
  assert.equal(rows[0]?.timeFrom, "17:30");
  assert.equal(rows[0]?.timeTo, "19:00");
  assert.equal(rows[0]?.status, "cho");
});

test("tháng của tôi đủ mọi ngày đến hôm nay, ngày trống là chưa chấm", () => {
  const rows = fillMonthDays("2026-12", "2026-12-03", [
    { work_date: "2026-12-02", start: "07:30", end: "17:00", status: "Có mặt", note: "", missing: false, project_id: "p1" },
  ]);
  assert.deepEqual(rows.map((row) => row.work_date), ["2026-12-03", "2026-12-02", "2026-12-01"]);
  assert.equal(rows[0]?.status, "Chưa chấm");
  assert.equal(rows[1]?.start, "07:30");
  assert.equal(rows[2]?.missing, true);
});

test("tháng cũ đủ hết tháng, tháng sau chưa tới thì trống", () => {
  const past = fillMonthDays("2026-02", "2026-03-02", []);
  assert.equal(past[0]?.work_date, "2026-02-28");
  assert.equal(past.at(-1)?.work_date, "2026-02-01");
  assert.equal(past.length, 28);
  assert.deepEqual(fillMonthDays("2026-04", "2026-03-02", []), []);
});
