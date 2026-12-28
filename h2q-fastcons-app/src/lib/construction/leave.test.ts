import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkLeaveInput,
  leaveByDay,
  leaveClash,
  leaveCounted,
  leaveDayUnits,
  leaveMonths,
  leaveNote,
  leaveOverlaps,
  leavePaid,
  leaveSplit,
  leaveTotal,
  weekRange,
  type LeaveRow,
} from "./leave.ts";

function row(patch: Partial<LeaveRow>): LeaveRow {
  return { id: "r", worker_id: "a", date_from: "2026-12-28", date_to: "2026-12-28", part: "ca_ngay", reason: "phep_nam", note: "", status: "nhan", ...patch };
}

test("ngày nghỉ bỏ Chủ nhật và ngày lễ", () => {
  assert.equal(leaveDayUnits("2026-12-27", "ca_ngay", {}), 0);
  assert.equal(leaveDayUnits("2027-01-01", "ca_ngay", { holidays: ["2027-01-01"] }), 0);
  assert.equal(leaveDayUnits("2026-12-28", "ca_ngay", {}), 1);
});

test("thứ 7 khối văn phòng tính nửa ngày, khối kỹ thuật cả ngày", () => {
  assert.equal(leaveDayUnits("2026-12-26", "ca_ngay", { khoi: "van_phong" }), 0.5);
  assert.equal(leaveDayUnits("2026-12-26", "ca_ngay", { khoi: "ky_thuat" }), 1);
});

test("nghỉ sáng hoặc chiều tính nửa ngày", () => {
  assert.equal(leaveDayUnits("2026-12-28", "sang", {}), 0.5);
  assert.equal(leaveDayUnits("2026-12-28", "chieu", { khoi: "ky_thuat" }), 0.5);
});

test("đơn thứ 6 đến thứ 2 khối kỹ thuật là 3 ngày làm việc", () => {
  assert.equal(leaveTotal(row({ date_from: "2026-12-25", date_to: "2026-12-28" }), { khoi: "ky_thuat" }), 3);
  assert.equal(leaveTotal(row({ date_from: "2026-12-25", date_to: "2026-12-28" }), { khoi: "van_phong" }), 2.5);
});

test("đơn trùng ngày thì trùng, sáng và chiều cùng ngày thì không", () => {
  assert.equal(leaveOverlaps(row({ date_from: "2026-12-28", date_to: "2026-12-30" }), row({ date_from: "2026-12-30", date_to: "2027-01-02" })), true);
  assert.equal(leaveOverlaps(row({ date_from: "2026-12-28", date_to: "2026-12-29" }), row({ date_from: "2026-12-30", date_to: "2026-12-30" })), false);
  assert.equal(leaveOverlaps(row({ part: "sang" }), row({ part: "chieu" })), false);
  assert.equal(leaveOverlaps(row({ part: "sang" }), row({ part: "sang" })), true);
  assert.equal(leaveOverlaps(row({ part: "ca_ngay" }), row({ part: "chieu" })), true);
});

test("kiểm tra đơn: nửa ngày và nghỉ bù chỉ một ngày, ngày đến không trước ngày từ", () => {
  assert.equal(checkLeaveInput({ date_from: "2026-12-28", date_to: "2026-12-29", part: "ca_ngay", reason: "phep_nam" }), "");
  assert.match(checkLeaveInput({ date_from: "2026-12-28", date_to: "2026-12-29", part: "sang", reason: "phep_nam" }), /một ngày/);
  assert.match(checkLeaveInput({ date_from: "2026-12-28", date_to: "2026-12-29", part: "ca_ngay", reason: "nghi_bu" }), /Nghỉ bù/);
  assert.match(checkLeaveInput({ date_from: "2026-12-29", date_to: "2026-12-28", part: "ca_ngay", reason: "om" }), /Đến ngày/);
  assert.match(checkLeaveInput({ date_from: "2026-12-28", date_to: "2026-12-28", part: "ca_ngay", reason: "di_choi" }), /lý do/);
  assert.match(checkLeaveInput({ date_from: "", date_to: "2026-12-28", part: "ca_ngay", reason: "om" }), /Chọn/);
  assert.match(checkLeaveInput({ date_from: "2026-01-01", date_to: "2026-12-28", part: "ca_ngay", reason: "om" }), /62 ngày/);
});

test("chỉ phép năm và hiếu hỷ có lương", () => {
  assert.equal(leavePaid("phep_nam"), true);
  assert.equal(leavePaid("hieu_hy"), true);
  assert.equal(leavePaid("om"), false);
  assert.equal(leavePaid("khong_luong"), false);
  assert.equal(leavePaid("nghi_bu"), false);
  assert.equal(leaveNote("phep_nam", "ca_ngay"), "Nghỉ phép năm · cả ngày");
  assert.equal(leaveNote("om", "chieu"), "Nghỉ ốm · buổi chiều");
});

test("nghỉ mà chấm đủ ca thì không cộng phép và đánh dấu xem lại", () => {
  assert.equal(leaveCounted(1, 1), 0);
  assert.equal(leaveCounted(0.5, 0.5), 0.5);
  assert.equal(leaveCounted(1, 0.5), 0.5);
  assert.equal(leaveCounted(1, 0), 1);
  assert.equal(leaveClash(1, 1), true);
  assert.equal(leaveClash(0.5, 0.5), false);
  assert.equal(leaveClash(1, 0), false);
});

test("tổng nghỉ tháng chỉ tính đơn đã nhận, nghỉ bù không vào phép", () => {
  const rows = [
    row({ id: "1", date_from: "2026-12-28", date_to: "2026-12-29", reason: "phep_nam" }),
    row({ id: "2", date_from: "2026-12-30", date_to: "2026-12-30", reason: "om" }),
    row({ id: "3", date_from: "2026-12-31", date_to: "2026-12-31", reason: "nghi_bu" }),
    row({ id: "4", date_from: "2026-12-21", date_to: "2026-12-21", reason: "phep_nam", status: "cho" }),
    row({ id: "5", date_from: "2026-11-30", date_to: "2026-12-01", reason: "hieu_hy" }),
  ];
  const split = leaveSplit(rows, { from: "2026-12-01", to: "2026-12-31", workedOf: (date) => (date === "2026-12-29" ? 1 : 0) });
  assert.equal(split.paid, 2);
  assert.equal(split.unpaid, 1);
  assert.equal(split.byDate.get("2026-12-31")?.rows[0].reason, "nghi_bu");
  assert.equal(split.byDate.get("2026-12-29")?.clash, true);
  assert.equal(split.byDate.get("2026-12-28")?.clash, false);
  assert.equal(split.byDate.has("2026-12-21"), false);
  assert.equal(split.byDate.has("2026-11-30"), false);
});

test("thứ 7 khối văn phòng: chiều không phải ngày làm, tắt nửa ngày thì tính như thường", () => {
  assert.equal(leaveDayUnits("2026-12-26", "chieu", { khoi: "van_phong" }), 0);
  assert.equal(leaveDayUnits("2026-12-26", "sang", { khoi: "van_phong" }), 0.5);
  assert.equal(leaveDayUnits("2026-12-26", "ca_ngay", { khoi: "van_phong", saturdayHalf: false }), 1);
  assert.equal(leaveDayUnits("2026-12-26", "chieu", { khoi: "van_phong", saturdayHalf: false }), 0.5);
  assert.equal(leaveTotal(row({ date_from: "2026-12-26", date_to: "2026-12-26", part: "chieu" }), { khoi: "van_phong" }), 0);
});

test("thứ 7 văn phòng đã chấm đủ buổi sáng thì nghỉ không cộng thêm và báo trùng", () => {
  const split = leaveSplit([row({ date_from: "2026-12-26", date_to: "2026-12-26" })], {
    from: "2026-12-01",
    to: "2026-12-31",
    khoi: "van_phong",
    workedOf: () => 0.5,
  });
  assert.equal(split.paid, 0);
  assert.equal(split.byDate.get("2026-12-26")?.clash, true);
  assert.equal(leaveClash(0.5, 0.5, 0.5), true);
  assert.equal(leaveCounted(0.5, 0.5, 0.5), 0);
});

test("sáng và chiều cùng ngày: cộng tối đa một ngày, ghi đủ hai lý do", () => {
  const rows = [
    row({ id: "s", part: "sang", reason: "phep_nam" }),
    row({ id: "c", part: "chieu", reason: "om" }),
  ];
  const free = leaveSplit(rows, { from: "2026-12-01", to: "2026-12-31" });
  assert.equal(free.paid, 0.5);
  assert.equal(free.unpaid, 0.5);
  assert.equal(free.byDate.get("2026-12-28")?.note, "Nghỉ phép năm · buổi sáng; Nghỉ ốm · buổi chiều");
  assert.equal(free.byDate.get("2026-12-28")?.clash, false);
  const worked = leaveSplit(rows, { from: "2026-12-01", to: "2026-12-31", workedOf: () => 0.5 });
  assert.equal(worked.paid + worked.unpaid, 0.5);
  assert.equal(worked.byDate.get("2026-12-28")?.clash, true);
});

test("đơn chạm hai tháng thì kiểm cả hai kỳ chốt", () => {
  assert.deepEqual(leaveMonths(row({ date_from: "2026-12-30", date_to: "2027-01-02" })), ["2026-12", "2027-01"]);
  assert.deepEqual(leaveMonths(row({})), ["2026-12"]);
});

test("tuần này và tuần sau tính từ thứ 2 đến Chủ nhật", () => {
  assert.deepEqual(weekRange("2026-12-28", "hom_nay"), { from: "2026-12-28", to: "2026-12-28" });
  assert.deepEqual(weekRange("2026-12-30", "tuan_nay"), { from: "2026-12-28", to: "2027-01-03" });
  assert.deepEqual(weekRange("2027-01-03", "tuan_nay"), { from: "2026-12-28", to: "2027-01-03" });
  assert.deepEqual(weekRange("2026-12-28", "tuan_sau"), { from: "2027-01-04", to: "2027-01-10" });
});

test("ai nghỉ theo ngày: bỏ Chủ nhật, bỏ đơn không nhận hoặc đã hủy", () => {
  const rows = [
    row({ id: "1", worker_id: "a", date_from: "2026-12-26", date_to: "2026-12-28" }),
    row({ id: "2", worker_id: "b", date_from: "2026-12-28", date_to: "2026-12-28", status: "cho" }),
    row({ id: "3", worker_id: "c", date_from: "2026-12-28", date_to: "2026-12-28", status: "khong" }),
    row({ id: "4", worker_id: "d", date_from: "2026-12-28", date_to: "2026-12-28", status: "huy" }),
  ];
  const days = leaveByDay(rows, "2026-12-26", "2026-12-28");
  assert.deepEqual(days.map((day) => day.date), ["2026-12-26", "2026-12-28"]);
  assert.deepEqual(days[1].rows.map((item) => item.id), ["1", "2"]);
});
