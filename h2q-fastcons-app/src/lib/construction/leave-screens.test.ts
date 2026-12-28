import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../..");

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

test("API đơn nghỉ kiểm đơn, trùng ngày, tháng chốt, nghỉ bù và báo dán SQL", () => {
  const api = read("app/api/attendance/leave/route.ts");
  assert.match(api, /checkLeaveInput/);
  assert.match(api, /leaveOverlaps/);
  assert.match(api, /leaveMonths/);
  assert.match(api, /attendance_closes/);
  assert.match(api, /comp_rest/);
  assert.match(api, /canReviewAttendance/);
  assert.match(api, /20261228101000_run_leave_requests\.sql/);
  assert.match(api, /action === "nhap_ho"/);
  assert.match(api, /action === "duyet"/);
  assert.match(api, /action === "huy"/);
  assert.match(api, /Chủ nhật đã làm/);
});

test("nhân sự xin nghỉ trong tab Của tôi, không dùng ô sổ", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Xin nghỉ/);
  assert.match(mine, /<LeaveMine/);
  assert.equal(mine.includes("<select"), false);
  const form = read("components/manage/LeaveMine.tsx");
  assert.match(form, /Gửi đơn nghỉ/);
  assert.match(form, /ngày làm việc/);
  assert.match(form, /leaveTotal/);
  assert.match(form, /askConfirm/);
  assert.match(form, /LEAVE_REASONS/);
  assert.equal(form.includes("<select"), false);
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /leave_requests/);
  assert.match(mineApi, /leaveSplit/);
  assert.match(mineApi, /saturdayHalf/);
});

test("API đơn nghỉ chặn đơn không có ngày làm, Chủ nhật đã gắn nghỉ bù và tháng của Chủ nhật đã chốt", () => {
  const api = read("app/api/attendance/leave/route.ts");
  assert.match(api, /leaveTotal/);
  assert.match(api, /không có ngày làm việc/);
  assert.match(api, /đã gắn nghỉ bù/);
  assert.match(api, /Tháng của Chủ nhật này đã chốt/);
  assert.match(api, /nhan_cong/);
  assert.match(api, /saturdayHalf/);
});

test("form nghỉ bù khóa ô đến ngày, tab Ngày nghỉ đếm người không đếm đơn", () => {
  const form = read("components/manage/LeaveMine.tsx");
  assert.match(form, /disabled=\{reason === "nghi_bu"\}/);
  assert.match(form, /không phải ngày làm việc/);
  const board = read("components/manage/LeaveBoard.tsx");
  assert.match(board, /new Set\(day\.rows\.map/);
  assert.match(board, /disabled=\{reason === "nghi_bu"\}/);
});

test("người duyệt có tab Ngày nghỉ: hôm nay, tuần này, tuần sau, chờ duyệt, nhập hộ", () => {
  const desk = read("components/manage/ClockDesk.tsx");
  assert.match(desk, /Ngày nghỉ/);
  assert.match(desk, /<LeaveBoard/);
  const board = read("components/manage/LeaveBoard.tsx");
  for (const text of ["Hôm nay", "Tuần này", "Tuần sau", "Chờ duyệt", "Nhập hộ", "Không nhận", "Chủ nhật đã làm", "Hủy đơn"]) {
    assert.match(board, new RegExp(text));
  }
  assert.match(board, /weekRange/);
  assert.match(board, /leaveByDay/);
});

test("tháng, Excel và lương đọc đơn nghỉ đã nhận", () => {
  const month = read("app/api/attendance/month/route.ts");
  assert.match(month, /leave_requests/);
  assert.match(month, /leaveSplit/);
  assert.match(month, /leaveClash/);
  const xlsx = read("app/api/attendance/month/xlsx/route.ts");
  assert.match(xlsx, /Nghỉ có lương/);
  assert.match(xlsx, /Nghỉ không lương/);
  const payroll = read("app/api/payroll/route.ts");
  assert.match(payroll, /leave_requests/);
  assert.match(payroll, /leaveSplit/);
  const board = read("components/manage/MonthClock.tsx");
  assert.match(board, /Nghỉ có lương/);
  assert.match(board, /Nghỉ mà có chấm/);
});

test("chấm công đọc khối qua hàm dùng chung, không bị RLS lương che với nhân viên và người duyệt công", () => {
  const helper = read("lib/data/khoi-read.ts");
  assert.match(helper, /createSupabaseAdmin/);
  assert.match(helper, /select\("khoi"\)/);
  assert.match(helper, /select\("worker_id, khoi"\)/);
  for (const path of [
    "app/api/attendance/leave/route.ts",
    "app/api/attendance/mine/route.ts",
    "app/api/attendance/month/route.ts",
    "app/api/attendance/month/xlsx/route.ts",
    "app/api/attendance/claims/route.ts",
  ]) {
    const text = read(path);
    assert.equal(/from\("pay_terms"\)\.select\("(worker_id, )?khoi"\)/.test(text), false, `${path} còn tự đọc khối`);
    assert.match(text, /khoi-read/, `${path} chưa dùng hàm đọc khối`);
  }
});

test("hướng dẫn có mục xin nghỉ", () => {
  const guide = read("components/guide/UserGuide.tsx");
  assert.match(guide, /Xin nghỉ/);
  assert.match(guide, /Ngày nghỉ/);
});
