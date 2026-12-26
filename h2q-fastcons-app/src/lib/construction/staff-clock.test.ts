import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clockAction,
  clockCheer,
  clockCustomers,
  clockNowHoChiMinh,
  gpsCheckText,
  gpsMark,
  hideGps,
  monthSummary,
  nextPunch,
  noteOffered,
  noteRequired,
  otAction,
  payDaysFromAttendance,
  reviewCounts,
  shiftClosed,
  shiftCredit,
  staffDayFromPunches,
  staffOvertimeMinutes,
} from "./staff-clock.ts";

test("thứ tự tự chấm là vào ca, tan ca, tăng ca vào, kết thúc tăng ca", () => {
  assert.equal(nextPunch([]), "vao");
  assert.equal(nextPunch(["vao"]), "tan");
  assert.equal(nextPunch(["vao", "tan"]), "tang_ca_vao");
  assert.equal(nextPunch(["vao", "tan", "tang_ca_vao"]), "tang_ca_ra");
  assert.equal(nextPunch(["vao", "tan", "tang_ca_vao", "tang_ca_ra"]), null);
});

test("tan ca rồi thì ca chính đã xong, tăng ca là bước thêm", () => {
  assert.equal(shiftClosed([]), false);
  assert.equal(shiftClosed(["vao"]), false);
  assert.equal(shiftClosed(["vao", "tan"]), true);
  assert.equal(clockAction([]), "vao");
  assert.equal(clockAction(["vao"]), "tan");
  assert.equal(clockAction(["vao", "tan"]), null);
  assert.equal(otAction(["vao", "tan"]), "tang_ca_vao");
  assert.equal(otAction(["vao", "tan", "tang_ca_vao"]), "tang_ca_ra");
  assert.equal(otAction(["vao", "tan", "tang_ca_vao", "tang_ca_ra"]), null);
});

test("giờ chấm luôn dạng 07:30", () => {
  assert.match(clockNowHoChiMinh(new Date("2026-12-24T00:05:00Z")), /^\d{2}:\d{2}$/);
});

test("dòng để nguyên thì tính, phủ quyết thì không tính", () => {
  assert.equal(reviewCounts(null), true);
  assert.equal(reviewCounts("dong_y"), true);
  assert.equal(reviewCounts("phu_quyet"), false);
});

test("tăng ca tự chấm lấy từ hai lần bấm, không thành ngày công thứ hai", () => {
  const day = staffDayFromPunches([
    { kind: "vao", at: "07:28", review: "dong_y" },
    { kind: "tan", at: "17:05", review: "dong_y" },
    { kind: "tang_ca_vao", at: "17:30", review: "dong_y" },
    { kind: "tang_ca_ra", at: "19:00", review: "dong_y" },
  ]);
  assert.equal(day.start, "07:28");
  assert.equal(day.end, "17:05");
  assert.equal(day.otStart, "17:30");
  assert.equal(day.otEnd, "19:00");
  assert.equal(day.missing, false);
  assert.equal(staffOvertimeMinutes(day), 90);
});

test("phủ quyết tăng ca thì giờ tăng ca không cộng", () => {
  const day = staffDayFromPunches([
    { kind: "vao", at: "07:30", review: "dong_y" },
    { kind: "tan", at: "17:00", review: "dong_y" },
    { kind: "tang_ca_vao", at: "17:30", review: "phu_quyet" },
    { kind: "tang_ca_ra", at: "19:00", review: "dong_y" },
  ]);
  assert.equal(staffOvertimeMinutes(day), 0);
});

test("tổng kết tháng bỏ dòng phủ quyết", () => {
  const sum = monthSummary([
    { workerId: "a", workDate: "2026-12-01", group: "nhan_vien", present: true, missing: false, otMinutes: 90, review: "dong_y" },
    { workerId: "a", workDate: "2026-12-02", group: "nhan_vien", present: true, missing: false, otMinutes: 60, review: "phu_quyet" },
    { workerId: "b", workDate: "2026-12-01", group: "cong_nhan", present: true, missing: true, otMinutes: 0, review: "dong_y" },
  ]);
  assert.equal(sum.people, 2);
  assert.equal(sum.days, 2);
  assert.equal(sum.missing, 1);
  assert.equal(sum.otHours, 1.5);
  assert.equal(sum.vetoed, 1);
});

test("định vị trong vùng là khớp, ngoài vùng ghi số mét lệch", () => {
  const ring: Array<[number, number]> = [
    [10.0, 106.0],
    [10.0, 106.01],
    [10.01, 106.01],
    [10.01, 106.0],
  ];
  const inside = gpsMark({ lat: 10.005, lng: 106.005, accuracy: 12, ring });
  assert.equal(inside.flag, "khop");
  assert.equal(inside.meters, 0);
  const outside = gpsMark({ lat: 10.02, lng: 106.005, accuracy: 12, ring });
  assert.equal(outside.flag, "lech");
  assert.ok(outside.meters > 500);
});

test("không có vị trí hoặc độ chính xác bằng không thì nghi thiếu hoặc ảo", () => {
  const ring: Array<[number, number]> = [
    [10.0, 106.0],
    [10.0, 106.01],
    [10.01, 106.01],
    [10.01, 106.0],
  ];
  assert.equal(gpsMark({ lat: null, lng: null, accuracy: null, ring }).flag, "thieu");
  assert.equal(gpsMark({ lat: 10.005, lng: 106.005, accuracy: 0, ring }).flag, "nghi_ao");
});

test("nhảy vị trí quá nhanh giữa hai lần chấm thì nghi ảo", () => {
  const ring: Array<[number, number]> = [
    [10.0, 106.0],
    [10.0, 106.01],
    [10.01, 106.01],
    [10.01, 106.0],
  ];
  const jump = gpsMark({
    lat: 10.005,
    lng: 106.005,
    accuracy: 10,
    ring,
    previous: { lat: 21.03, lng: 105.85, at: 1_000 },
    at: 1_000 + 120_000,
  });
  assert.equal(jump.flag, "nghi_ao");
});

test("lương bỏ dòng phủ quyết và không cộng ngày công từ ca tăng ca", () => {
  const days = payDaysFromAttendance([
    { work_date: "2026-12-24", status: "Có mặt", start_time: "07:28", end_time: "17:05", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
    { work_date: "2026-12-24", status: "Có mặt", start_time: "17:30", end_time: "19:00", review_status: "dong_y", shift_kind: "tang_ca", source: "tu_cham" },
    { work_date: "2026-12-25", status: "Có mặt", start_time: "07:30", end_time: "17:00", review_status: "phu_quyet", shift_kind: "ca", source: "tu_cham" },
  ]);
  assert.equal(days.length, 1);
  assert.equal(days[0]?.status, "Có mặt");
  assert.equal(days[0]?.overtimeMinutes, 90);
});

test("chỉ admin hệ thống nhận số mét lệch trên dòng nhân viên", () => {
  const row = { id: "1", gpsFlag: "lech", gpsMeters: 820, gpsAccuracy: 15 };
  assert.deepEqual(hideGps(row, false), { id: "1" });
  assert.deepEqual(hideGps(row, true), row);
});

test("vào sáng quên tan ca hoặc tan trước 16:30 là nửa ngày", () => {
  assert.equal(shiftCredit({ start: "07:30", end: "" }), "Nửa ngày");
  assert.equal(shiftCredit({ start: "07:30", end: "16:29" }), "Nửa ngày");
  assert.equal(shiftCredit({ start: "07:30", end: "16:30" }), "Có mặt");
  assert.equal(shiftCredit({ start: "07:30", end: "17:05" }), "Có mặt");
  assert.equal(shiftCredit({ start: "", end: "" }), "Vắng");
  const missing = staffDayFromPunches([{ kind: "vao", at: "07:30", review: "dong_y" }]);
  assert.equal(missing.status, "Nửa ngày");
  assert.equal(missing.present, true);
  assert.equal(missing.missing, true);
  const early = staffDayFromPunches([
    { kind: "vao", at: "07:30", review: "dong_y" },
    { kind: "tan", at: "15:10", review: "dong_y" },
  ]);
  assert.equal(early.status, "Nửa ngày");
  const full = staffDayFromPunches([
    { kind: "vao", at: "07:28", review: "dong_y" },
    { kind: "tan", at: "16:30", review: "dong_y" },
  ]);
  assert.equal(full.status, "Có mặt");
});

test("tan ca trước 16:30 bắt buộc ghi chú, trước 17:00 vẫn hiện ô ghi chú", () => {
  assert.equal(noteRequired("16:29"), true);
  assert.equal(noteRequired("16:30"), false);
  assert.equal(noteOffered("16:45"), true);
  assert.equal(noteOffered("17:00"), false);
});

test("lương nửa ngày lấy từ trạng thái Nửa ngày", () => {
  const days = payDaysFromAttendance([
    { work_date: "2026-12-24", status: "Nửa ngày", start_time: "07:30", end_time: null, review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
  ]);
  assert.equal(days[0]?.status, "Nửa ngày");
});

test("vào rồi tan ngay hoặc ở lại dưới 30 phút thì không tính công", () => {
  assert.equal(shiftCredit({ start: "23:27", end: "23:27" }), "Vắng");
  assert.equal(shiftCredit({ start: "16:31", end: "16:32" }), "Vắng");
  assert.equal(shiftCredit({ start: "07:30", end: "07:45" }), "Vắng");
  assert.equal(shiftCredit({ start: "17:00", end: "07:30" }), "Vắng");
  const instant = staffDayFromPunches([
    { kind: "vao", at: "23:27", review: "dong_y" },
    { kind: "tan", at: "23:27", review: "dong_y" },
  ]);
  assert.equal(instant.status, "Vắng");
  assert.equal(instant.present, false);
});

test("vào từ 11:30 hoặc chỉ làm chiều thì tối đa nửa ngày", () => {
  assert.equal(shiftCredit({ start: "15:00", end: "16:30" }), "Nửa ngày");
  assert.equal(shiftCredit({ start: "11:30", end: "17:00" }), "Nửa ngày");
  assert.equal(shiftCredit({ start: "11:29", end: "16:30" }), "Có mặt");
  assert.equal(shiftCredit({ start: "07:30", end: "08:00" }), "Nửa ngày");
});

test("vào từ 17:00 rồi quên tan thì không tính nửa ca", () => {
  assert.equal(shiftCredit({ start: "23:27", end: "" }), "Vắng");
  assert.equal(shiftCredit({ start: "17:00", end: "" }), "Vắng");
  assert.equal(shiftCredit({ start: "16:59", end: "" }), "Nửa ngày");
});

test("cùng ngày nhiều dòng thì lương lấy mức công cao nhất", () => {
  const days = payDaysFromAttendance([
    { work_date: "2026-12-24", status: "Có mặt", start_time: "07:28", end_time: "17:05", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
    { work_date: "2026-12-24", status: "Nửa ngày", start_time: "07:30", end_time: "11:30", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
  ]);
  assert.equal(days.length, 1);
  assert.equal(days[0]?.status, "Có mặt");
});

test("ca chính vắng thì tăng ca không cộng lương", () => {
  const days = payDaysFromAttendance([
    { work_date: "2026-12-24", status: "Có mặt", start_time: "23:27", end_time: "23:27", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
    { work_date: "2026-12-24", status: "Có mặt", start_time: "23:30", end_time: "23:50", review_status: "dong_y", shift_kind: "tang_ca", source: "tu_cham" },
  ]);
  assert.equal(days[0]?.status, "Vắng");
  assert.equal(days[0]?.overtimeMinutes, 0);
  const day = staffDayFromPunches([
    { kind: "vao", at: "23:27", review: "dong_y" },
    { kind: "tan", at: "23:27", review: "dong_y" },
    { kind: "tang_ca_vao", at: "23:30", review: "dong_y" },
    { kind: "tang_ca_ra", at: "23:50", review: "dong_y" },
  ]);
  assert.equal(staffOvertimeMinutes(day), 0);
});

test("lương dòng cũ 23:27-23:27 ghi đủ ca vẫn thành vắng", () => {
  const days = payDaysFromAttendance([
    { work_date: "2026-12-24", status: "Có mặt", start_time: "23:27", end_time: "23:27", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
  ]);
  assert.equal(days[0]?.status, "Vắng");
});

test("lương vẫn nửa ngày khi dòng cũ ghi đủ ca nhưng chưa tan hoặc tan sớm", () => {
  const missing = payDaysFromAttendance([
    { work_date: "2026-12-24", status: "Có mặt", start_time: "07:30", end_time: null, review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
  ]);
  assert.equal(missing[0]?.status, "Nửa ngày");
  const early = payDaysFromAttendance([
    { work_date: "2026-12-25", status: "Có mặt", start_time: "07:30", end_time: "15:10", review_status: "dong_y", shift_kind: "ca", source: "ky_su" },
  ]);
  assert.equal(early[0]?.status, "Nửa ngày");
  const edited = payDaysFromAttendance([
    { work_date: "2026-12-26", status: "Có mặt", start_time: "07:30", end_time: "15:10", review_status: "dong_y", shift_kind: "ca", source: "tu_cham", admin_edit: true },
  ]);
  assert.equal(edited[0]?.status, "Có mặt");
});

test("chấm công gom dự án cùng khách thành một tên khách", () => {
  const rows = clockCustomers([
    { id: "p1", code: "CT-01", name: "Nhà xưởng A", customer: "Meiko", customer_id: "c1" },
    { id: "p2", code: "CT-02", name: "Nhà xe A", customer: "Meiko", customer_id: "c1" },
    { id: "p3", code: "CT-03", name: "Kho B", customer: "Canon", customer_id: "c2" },
  ]);
  assert.deepEqual(rows.map((row) => row.name), ["Canon", "Meiko"]);
  assert.equal(rows.find((row) => row.name === "Meiko")?.project_code, "CT-01");
  assert.equal(rows.some((row) => row.name === "Nhà xưởng A" || row.name === "Nhà xe A"), false);
  const mixed = clockCustomers([
    { id: "p1", code: "CT-01", name: "Nhà xưởng A", customer: "Meiko", customer_id: "c1" },
    { id: "p4", code: "CT-04", name: "Kho chưa gắn khách", customer: "", customer_id: null },
  ]);
  assert.deepEqual(mixed.map((row) => row.name), ["Kho chưa gắn khách", "Meiko"]);
});

test("định vị theo điểm nhà máy khách: trong bán kính là khớp, ngoài thì lệch", () => {
  const inside = gpsMark({
    lat: 21.0285,
    lng: 105.8542,
    accuracy: 12,
    ring: null,
    point: { lat: 21.0286, lng: 105.8543, radius: 300 },
  });
  assert.equal(inside.flag, "khop");
  const outside = gpsMark({
    lat: 21.04,
    lng: 105.8542,
    accuracy: 12,
    ring: null,
    point: { lat: 21.0285, lng: 105.8542, radius: 300 },
  });
  assert.equal(outside.flag, "lech");
  assert.ok((outside.meters || 0) > 300);
});

test("GPS yếu vẫn đối chiếu check-in với nhà máy, không nuốt khoảng cách", () => {
  const inside = gpsMark({
    lat: 21.0286,
    lng: 105.8543,
    accuracy: 350,
    ring: null,
    point: { lat: 21.0285, lng: 105.8542, radius: 300 },
  });
  assert.equal(inside.flag, "khop");
  assert.ok((inside.meters || 0) > 0);
  assert.match(inside.label, /Khớp/);
  assert.match(inside.label, /cách nhà máy/);
  assert.match(inside.label, /GPS yếu/);
  const outside = gpsMark({
    lat: 21.04,
    lng: 105.8542,
    accuracy: 350,
    ring: null,
    point: { lat: 21.0285, lng: 105.8542, radius: 300 },
  });
  assert.equal(outside.flag, "lech");
  assert.match(outside.label, /Lệch/);
  assert.match(outside.label, /GPS yếu/);
});

test("chưa cài vị trí nhà máy thì báo rõ, không chỉ ghi GPS yếu", () => {
  const missing = gpsMark({
    lat: 21.0286,
    lng: 105.8543,
    accuracy: 350,
    ring: null,
    point: null,
  });
  assert.match(missing.label, /Chưa cài vị trí nhà máy/);
});

test("nhãn kiểm tra hiện toạ độ nhà máy và toạ độ check-in", () => {
  const text = gpsCheckText({
    label: "Khớp vùng · cách nhà máy 14 m · GPS yếu",
    factory: { lat: 21.0285, lng: 105.8542 },
    punch: { lat: 21.0286, lng: 105.8543 },
  });
  assert.match(text, /nhà máy 21\.0285, 105\.8542/);
  assert.match(text, /check-in 21\.0286, 105\.8543/);
});

test("câu xác nhận chấm công gọi đúng tên người, không dùng chữ bạn", () => {
  assert.equal(clockCheer("vao", "Nguyễn Văn Minh", "07:32"), "Chào buổi sáng, Minh. Chúc Minh một ngày làm việc thuận lợi.");
  assert.equal(clockCheer("vao", "Nguyễn Văn Minh", "13:05"), "Chào Minh. Xác nhận vào ca để bắt đầu buổi làm.");
  assert.equal(clockCheer("tan", "Nguyễn Văn Minh", "17:02"), "Cảm ơn Minh một ngày cố gắng. Xác nhận tan ca nhé.");
  assert.equal(clockCheer("tan", "Nguyễn Văn Minh", "15:10"), "Cảm ơn Minh. Hôm nay về sớm, xác nhận tan ca và ghi chú giúp mình.");
  assert.equal(clockCheer("tang_ca_vao", "Lan", "17:30"), "Lan xác nhận bắt đầu tăng ca nhé.");
  assert.equal(clockCheer("tang_ca_ra", "Lan", "19:00"), "Cảm ơn Lan. Xác nhận kết thúc tăng ca.");
  assert.equal(clockCheer("vao", "Nguyễn Văn Minh", "07:32").includes("bạn"), false);
});

test("cùng ngày hai dòng tăng ca không cộng đôi giờ", () => {
  const days = payDaysFromAttendance([
    { work_date: "2026-12-26", status: "Có mặt", start_time: "07:30", end_time: "17:00", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
    { work_date: "2026-12-26", status: "Có mặt", start_time: "17:30", end_time: "19:00", review_status: "dong_y", shift_kind: "tang_ca", source: "tu_cham" },
    { work_date: "2026-12-26", status: "Có mặt", start_time: "17:30", end_time: "19:00", review_status: "dong_y", shift_kind: "tang_ca", source: "tu_cham" },
  ]);
  assert.equal(days[0]?.overtimeMinutes, 90);
});

test("cuối tuần làm bù vẫn tính đủ ca như ngày thường", () => {
  assert.equal(shiftCredit({ start: "07:30", end: "16:30" }), "Có mặt");
  const days = payDaysFromAttendance([
    { work_date: "2026-12-26", status: "Có mặt", start_time: "07:30", end_time: "17:00", review_status: "dong_y", shift_kind: "ca", source: "tu_cham" },
    { work_date: "2026-12-26", status: "Có mặt", start_time: "17:30", end_time: "19:00", review_status: "dong_y", shift_kind: "tang_ca", source: "tu_cham" },
  ]);
  assert.equal(days[0]?.status, "Có mặt");
  assert.equal(days[0]?.overtimeMinutes, 90);
});

test("bảng công nhân bỏ dòng tự chấm và ca tăng ca", async () => {
  const { workerBoardStamp } = await import("./staff-clock.ts");
  assert.equal(workerBoardStamp({ source: "tu_cham", shift_kind: "ca" }), false);
  assert.equal(workerBoardStamp({ source: "ky_su", shift_kind: "tang_ca" }), false);
  assert.equal(workerBoardStamp({ source: "ky_su", shift_kind: "ca" }), true);
  assert.equal(workerBoardStamp({}), true);
});
