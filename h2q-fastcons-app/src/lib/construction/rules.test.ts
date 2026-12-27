import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acceptanceFields,
  assertCashDisbursement,
  assertCashMovement,
  assertLetterDue,
  assertBoqMove,
  assertChangeMove,
  assertQuoteMove,
  assertAreaName,
  assertQuoteReady,
  assertQuoteRejection,
  quoteLinesFromFindings,
  assertScheduleSave,
  shiftsOverlap,
  workShift,
  assertSurveyDeploy,
  assertSurveyForward,
  assertSurveyPhoto,
  assertSurveySubmit,
  assertWorkOrderMove,
  boqRowsFromSheet,
  canBillChange,
  canSeeQuote,
  canSeeRates,
  canSeeSiteWork,
  listedForDayWork,
  openProjectPlan,
  shownBoqMoney,
  cashAmount,
  cashBalance,
  cashCode,
  cashEntryKind,
  letterIsOverdue,
  letterLabel,
  letterYear,
  nextCashSeq,
  nextLetterSeq,
  canBillSlip,
  canBillWithAct,
  certificateTotals,
  isCalendarDay,
  reportRange,
  sheetsLocked,
  sharedWorkNames,
  onHand,
  paymentSettlement,
  parseQuantity,
  presentToday,
  canStartRun,
  estimateWorkItems,
  projectCounts,
  projectPhase,
  projectShelfRank,
  finishedTooOld,
  quoteLineAmount,
  remainingAdvance,
  retentionPercentFor,
  scheduleMark,
  shouldWriteAcceptanceAct,
  withinAcceptanceWindow,
} from "./rules.ts";

test("công trình xong quá 30 ngày chỉ hiện khi tìm", () => {
  assert.equal(projectShelfRank("dang_trien_khai"), 0);
  assert.equal(projectShelfRank("sap_bat_dau"), 1);
  assert.equal(projectShelfRank("xong"), 2);
  assert.equal(finishedTooOld("xong", "2026-11-01", "2026-12-15"), true);
  assert.equal(finishedTooOld("xong", "2026-12-01", "2026-12-15"), false);
  assert.equal(finishedTooOld("dang_trien_khai", "2026-01-01", "2026-12-15"), false);
});

test("hạng mục không có ngày kết thúc không bị gọi là trễ", () => {
  assert.deepEqual(scheduleMark({ plannedEnd: null, actualEnd: null }, "2026-12-14"), {
    mark: "chua_len_kh",
    lateDays: 0,
  });
  assert.deepEqual(scheduleMark({ plannedEnd: null, actualEnd: "2026-12-20" }, "2026-12-14"), {
    mark: "chua_len_kh",
    lateDays: 0,
  });
});

test("đúng ngày kết thúc vẫn đúng hạn, qua ngày thì trễ", () => {
  assert.deepEqual(scheduleMark({ plannedEnd: "2026-12-14", actualEnd: null }, "2026-12-14"), {
    mark: "dung_han",
    lateDays: 0,
  });
  assert.deepEqual(scheduleMark({ plannedEnd: "2026-12-01", actualEnd: null }, "2026-12-14"), {
    mark: "tre",
    lateDays: 13,
  });
});

test("đã có ngày làm xong thì xong, kể cả xong muộn", () => {
  assert.deepEqual(scheduleMark({ plannedEnd: "2026-12-01", actualEnd: "2026-12-20" }, "2026-12-14"), {
    mark: "xong",
    lateDays: 19,
  });
  assert.deepEqual(scheduleMark({ plannedEnd: "2026-12-20", actualEnd: "2026-12-01" }, "2026-12-14"), {
    mark: "xong",
    lateDays: 0,
  });
});

test("đúng 24 giờ vẫn trong hạn, quá 1 mili giây là trễ hạn", () => {
  assert.equal(
    withinAcceptanceWindow(new Date("2026-12-14T00:00:00.000Z"), new Date("2026-12-15T00:00:00.000Z")),
    true,
  );
  assert.equal(
    withinAcceptanceWindow(new Date("2026-12-14T00:00:00.000Z"), new Date("2026-12-15T00:00:00.001Z")),
    false,
  );
});

test("tiền giữ lại làm tròn đồng và không trừ khi tổng không dương", () => {
  assert.deepEqual(certificateTotals([1000, 500], 5), { gross: 1500, retentionAmount: 75, net: 1425 });
  assert.deepEqual(certificateTotals([1001], 10), { gross: 1001, retentionAmount: 100, net: 901 });
  assert.deepEqual(certificateTotals([0], 5), { gross: 0, retentionAmount: 0, net: 0 });
  assert.deepEqual(certificateTotals([-100], 5), { gross: -100, retentionAmount: 0, net: -100 });
  assert.throws(() => certificateTotals([1000], 101), /Tỷ lệ giữ lại từ 0 đến 100/);
  assert.throws(() => certificateTotals([1000], -1), /Tỷ lệ giữ lại từ 0 đến 100/);
});

test("chỉ nghiệm thu đã chứng nhận và chưa lên hồ sơ mới được thanh toán", () => {
  assert.equal(canBillSlip({ entryKind: "nghiem_thu", certified: true, alreadyBilled: false }), true);
  assert.equal(canBillSlip({ entryKind: "thuc_hien", certified: true, alreadyBilled: false }), false);
  assert.equal(canBillSlip({ entryKind: "nghiem_thu", certified: true, alreadyBilled: true }), false);
  assert.equal(canBillSlip({ entryKind: "nghiem_thu", certified: false, alreadyBilled: false }), false);
});

test("phát sinh chỉ vào thanh toán khi đã duyệt và chưa lên hồ sơ", () => {
  assert.equal(canBillChange("Approved", false), true);
  assert.equal(canBillChange("Draft", false), false);
  assert.equal(canBillChange("Submitted", false), false);
  assert.equal(canBillChange("Rejected", false), false);
  assert.equal(canBillChange("Approved", true), false);
});

test("biên bản chỉ lập khi nghiệm thu đã chốt", () => {
  assert.equal(
    shouldWriteAcceptanceAct({
      entryKind: "nghiem_thu",
      certified: true,
      approvalStatus: "Approved",
      awaitingNextLevel: false,
    }),
    true,
  );
  assert.equal(
    shouldWriteAcceptanceAct({
      entryKind: "nghiem_thu",
      certified: false,
      approvalStatus: "Rejected",
      awaitingNextLevel: false,
    }),
    true,
  );
  assert.equal(
    shouldWriteAcceptanceAct({
      entryKind: "nghiem_thu",
      certified: false,
      approvalStatus: "Pending Approval",
      awaitingNextLevel: true,
    }),
    false,
  );
  assert.equal(
    shouldWriteAcceptanceAct({
      entryKind: "thuc_hien",
      certified: false,
      approvalStatus: "Approved",
      awaitingNextLevel: false,
    }),
    false,
  );
});

test("phiếu nháp không làm đổi tồn kho", () => {
  assert.equal(
    onHand([
      { kind: "nhap", status: "posted", qty: 10 },
      { kind: "xuat", status: "draft", qty: 4 },
      { kind: "chuyen", status: "posted", qty: 3 },
    ]),
    7,
  );
});

test("thầu phụ lấy tỷ lệ giữ lại trên hợp đồng", () => {
  assert.equal(retentionPercentFor("chu_dau_tu", null, 5), 5);
  assert.equal(retentionPercentFor("thau_phu", 8, 5), 8);
  assert.throws(() => retentionPercentFor("thau_phu", null, 5), /Hợp đồng thầu phụ/);
});

test("ca chuẩn 07:30 đến 17:00 là đúng giờ, vào muộn hoặc quá 8 giờ là tăng ca", () => {
  const onTime = workShift("07:30", "17:00");
  assert.equal(onTime.late, false);
  assert.equal(onTime.workedMinutes, 480);
  assert.equal(onTime.overtimeMinutes, 0);
  const late = workShift("08:00", "17:00");
  assert.equal(late.late, true);
  assert.equal(late.overtimeMinutes, 0);
  const extra = workShift("07:30", "19:00");
  assert.equal(extra.late, false);
  assert.equal(extra.overtimeMinutes, 120);
  assert.throws(() => workShift("17:00", "08:00"), /Giờ ra phải sau giờ vào/);
  const extraShift = workShift("17:30", "20:00");
  assert.equal(extraShift.workedMinutes, 150);
  assert.equal(shiftsOverlap("07:30", "17:00", "17:00", "20:00"), false);
  assert.equal(shiftsOverlap("07:30", "17:00", "16:00", "18:00"), true);
});

test("hôm nay chỉ đếm người có mặt", () => {
  assert.equal(
    presentToday(
      [
        { workDate: "2026-12-14", status: "Có mặt" },
        { workDate: "2026-12-14", status: "Vắng" },
        { workDate: "2026-12-13", status: "Có mặt" },
      ],
      "2026-12-14",
    ),
    1,
  );
});

test("file dự toán phải có cột code", () => {
  assert.throws(() => boqRowsFromSheet([{ description: "Đào đất" }]), /File thiếu cột code/);
  assert.deepEqual(boqRowsFromSheet([{ code: "A1", description: "Đào đất", unit: "m3", planned_qty: "12", rate: "1000" }]), [
    { code: "A1", description: "Đào đất", unit: "m3", planned_qty: 12, rate: 1000 },
  ]);
});

test("sổ quỹ thu cộng, chi trừ, và không chi quá tồn", () => {
  assert.equal(cashAmount(10.6), 11);
  assert.throws(() => cashAmount(0), /Số tiền phải lớn hơn 0/);
  assert.equal(cashBalance(1_000_000, [{ kind: "thu", amount: 500_000 }, { kind: "chi", amount: 200_000 }]), 1_300_000);
  assert.doesNotThrow(() => assertCashDisbursement(1_300_000, 1_300_000));
  assert.throws(() => assertCashDisbursement(1_300_000, 1_300_001), /Không đủ tiền trong quỹ/);
  assert.equal(nextCashSeq(["PT-00001", "PC-00009", "PT-00003"], "thu"), 4);
  assert.equal(cashCode("chi", 4), "PC-00004");
});

test("biên bản nghiệm thu phải có địa điểm và không cho làm tiếp khi từ chối", () => {
  assert.throws(() => acceptanceFields({ accepted: true, nextWorkAllowed: true, repairRequest: "", place: " " }), /Nhập địa điểm/);
  const rejected = acceptanceFields({ accepted: false, nextWorkAllowed: true, repairRequest: "Sai cao độ", place: "Trục A" });
  assert.equal(rejected.result, "khong_chap_nhan");
  assert.equal(rejected.nextWorkAllowed, false);
  const accepted = acceptanceFields({ accepted: true, nextWorkAllowed: false, repairRequest: "Trát lại", place: "Trục A" });
  assert.equal(accepted.result, "chap_nhan");
  assert.equal(accepted.nextWorkAllowed, false);
  assert.equal(accepted.repairRequest, "Trát lại");
});

test("chỉ biên bản chấp nhận mới được thanh toán", () => {
  assert.equal(canBillWithAct({ entryKind: "nghiem_thu", certified: true, alreadyBilled: false, actResult: "chap_nhan" }), true);
  assert.equal(canBillWithAct({ entryKind: "nghiem_thu", certified: true, alreadyBilled: false, actResult: "khong_chap_nhan" }), false);
  assert.equal(canBillWithAct({ entryKind: "nghiem_thu", certified: true, alreadyBilled: false, actResult: null }), false);
});

test("thanh toán trừ giữ lại và thu hồi tạm ứng, không trừ quá thành tiền", () => {
  assert.equal(remainingAdvance(10_000_000, 4_000_000), 6_000_000);
  assert.equal(paymentSettlement({ gross: 10_000_000, retentionAmount: 500_000, advanceRecovery: 2_000_000 }), 7_500_000);
  assert.throws(() => paymentSettlement({ gross: 1_000_000, retentionAmount: 800_000, advanceRecovery: 300_000 }), /vượt thành tiền/);
});

test("hạng mục trễ phải có lý do, ngày kết thúc không trước ngày bắt đầu", () => {
  assert.throws(
    () => assertScheduleSave({ plannedStart: "2026-12-01", plannedEnd: "2026-11-01", actualStart: null, actualEnd: null, delayReason: "" }, "2026-12-14"),
    /không trước ngày bắt đầu/,
  );
  assert.throws(
    () => assertScheduleSave({ plannedStart: "2026-12-01", plannedEnd: "2026-12-10", actualStart: null, actualEnd: null, delayReason: "" }, "2026-12-14"),
    /phải ghi lý do/,
  );
  assert.doesNotThrow(() =>
    assertScheduleSave({ plannedStart: "2026-12-01", plannedEnd: "2026-12-10", actualStart: null, actualEnd: null, delayReason: "Chờ mặt bằng" }, "2026-12-14"),
  );
});

test("tạm ứng làm giảm quỹ, hoàn ứng không vượt số đang giữ", () => {
  assert.equal(cashBalance(1_000, [{ kind: "tam_ung", amount: 400 }, { kind: "hoan_ung", amount: 100 }]), 700);
  assert.equal(cashBalance(1_000, [{ kind: cashEntryKind("tam_ung"), amount: 400 }]), 600);
  assert.throws(
    () => assertCashMovement({ kind: "hoan_ung", amount: 500, counterparty: "An", fundBalance: 700, outstanding: 300 }),
    /Hoàn ứng vượt/,
  );
  assert.throws(() => assertCashMovement({ kind: "chi", amount: 10, counterparty: " ", fundBalance: 700, outstanding: 0 }), /người nộp hoặc người nhận/);
});

test("công văn đến quá hạn khi chưa xong", () => {
  assert.equal(letterIsOverdue({ direction: "den", status: "dang_xu_ly", dueOn: "2026-12-01" }, "2026-12-14"), true);
  assert.equal(letterIsOverdue({ direction: "den", status: "da_xong", dueOn: "2026-12-01" }, "2026-12-14"), false);
  assert.throws(() => assertLetterDue("2026-12-14", "2026-12-01"), /không trước ngày đến/);
});

test("số công văn mỗi năm một dãy", () => {
  assert.equal(letterYear("2026-12-14"), 2026);
  assert.equal(nextLetterSeq([]), 1);
  assert.equal(nextLetterSeq([1, 4]), 5);
  assert.equal(letterLabel("di", 15, "H2Q-CV"), "15/H2Q-CV");
  assert.equal(letterLabel("den", 3, "12/CDT-CV"), "12/CDT-CV");
});

test("hợp đồng nháp có khối lượng mới kích hoạt, đang thực hiện mới kết thúc", () => {
  assert.doesNotThrow(() => assertWorkOrderMove("Draft", "Active", { lineValue: 1000, retentionPercent: 5 }));
  assert.throws(() => assertWorkOrderMove("Draft", "Active", { lineValue: 0, retentionPercent: 5 }), /chưa có khối lượng/);
  assert.throws(() => assertWorkOrderMove("Draft", "Closed", { lineValue: 1000, retentionPercent: 5 }), /đang thực hiện/);
  assert.doesNotThrow(() => assertWorkOrderMove("Active", "Closed", { lineValue: 1000, retentionPercent: 5 }));
});

test("dự toán chỉ trình khi có đầu việc, chỉ duyệt bản đã trình", () => {
  assert.throws(() => assertBoqMove("Draft", "Submitted", 0), /chưa có đầu việc/);
  assert.doesNotThrow(() => assertBoqMove("Draft", "Submitted", 2));
  assert.throws(() => assertBoqMove("Draft", "Approved", 2), /đã trình/);
  assert.doesNotThrow(() => assertBoqMove("Submitted", "Approved", 2));
});

test("báo giá gửi rồi mới chọn hoặc loại", () => {
  assert.doesNotThrow(() => assertQuoteMove("Draft", "Sent", { score: null, review: "" }));
  assert.throws(() => assertQuoteMove("Draft", "Accepted", { score: 5, review: "" }), /đã gửi/);
  assert.throws(() => assertQuoteMove("Sent", "Accepted", { score: null, review: "" }), /điểm từ 1 đến 5/);
  assert.throws(() => assertQuoteMove("Sent", "Rejected", { score: null, review: " " }), /ghi lý do/);
  assert.doesNotThrow(() => assertQuoteMove("Sent", "Accepted", { score: 4, review: "" }));
});

test("phát sinh phải có lý do khi trình và khi từ chối", () => {
  assert.throws(() => assertChangeMove("Draft", "Submitted", { reason: "", decisionNote: "" }), /phải có lý do/);
  assert.doesNotThrow(() => assertChangeMove("Draft", "Submitted", { reason: "Chủ đầu tư yêu cầu", decisionNote: "" }));
  assert.throws(() => assertChangeMove("Submitted", "Rejected", { reason: "Có", decisionNote: "" }), /ghi lý do/);
  assert.doesNotThrow(() => assertChangeMove("Submitted", "Approved", { reason: "Có", decisionNote: "" }));
});

test("khảo sát phải chia khu vực, mỗi vấn đề có ảnh và cách triển khai", () => {
  const areas = [{ name: "Tầng 1" }];
  const ready = [{ title: "Nứt tường", photoCount: 1, areaName: "Tầng 1" }];
  assert.throws(() => assertSurveyPhoto("  "), /ghi chú/);
  assert.throws(() => assertAreaName("  ", []), /tên khu vực/);
  assert.throws(() => assertAreaName("Tầng 1", ["tầng 1"]), /đã có/);
  assert.doesNotThrow(() => assertAreaName("Mái", ["Tầng 1"]));
  assert.throws(() => assertSurveySubmit({ approach: "", areas, findings: ready }), /cách thức triển khai/);
  assert.throws(() => assertSurveySubmit({ approach: "Làm từ móng", areas: [], findings: [] }), /khu vực/);
  assert.throws(() => assertSurveySubmit({ approach: "Làm từ móng", areas, findings: [] }), /vấn đề kiểm tra/);
  assert.throws(() => assertSurveySubmit({ approach: "Làm từ móng", areas: [{ name: "Mái" }], findings: ready }), /Mái chưa có vấn đề/);
  assert.throws(() => assertSurveySubmit({ approach: "Làm từ móng", areas, findings: [{ title: "Nứt", photoCount: 0, areaName: "Tầng 1" }] }), /ít nhất một ảnh/);
  assert.doesNotThrow(() => assertSurveySubmit({ approach: "Làm từ móng", areas, findings: ready }));
  assert.throws(() => assertQuoteRejection("mo", "Khách hủy"), /đang báo giá hoặc đã chốt/);
  assert.throws(() => assertQuoteRejection("da_bao_gia", " "), /ghi lý do/);
  assert.doesNotThrow(() => assertQuoteRejection("dang_bao_gia", "Khách bảo dừng"));
  assert.doesNotThrow(() => assertQuoteRejection("da_bao_gia", "Khách không nhận giá"));
});

test("số lượng nhận dấu phẩy thập phân và không nhận chữ", () => {
  assert.equal(parseQuantity("12,5"), 12.5);
  assert.equal(parseQuantity("1.500.000"), 1500000);
  assert.equal(parseQuantity("1.500,5"), 1500.5);
  assert.equal(Number.isFinite(parseQuantity("abc")), false);
});

test("đưa vấn đề kiểm tra vào khung giá không tạo trùng dòng", () => {
  const lines = quoteLinesFromFindings(
    [{ id: "a", title: "Móng" }, { id: "b", title: "Tường" }],
    [{ findingId: "a", description: "Móng", qty: 3, rate: 1000 }],
  );
  assert.equal(lines.length, 2);
  assert.equal(lines[1].description, "Tường");
  assert.throws(() => assertQuoteReady([{ description: "Móng", qty: 1, rate: 50000, unit: "" }], true), /đơn vị/);
  assert.throws(() => assertQuoteReady([{ description: "Móng", qty: 1, rate: 0, unit: "m2" }], true), /đơn giá/);
  assert.doesNotThrow(() => assertQuoteReady([{ description: "Móng", qty: 1, rate: 50000, unit: "m2" }], true));
});

test("chỉ chuyển báo giá sau khi đã gửi, chỉ triển khai sau khi chốt giá", () => {
  assert.throws(() => assertSurveyForward("mo"), /đã gửi/);
  assert.doesNotThrow(() => assertSurveyForward("da_gui"));
  assert.throws(() => assertQuoteReady([]), /chưa có hạng mục/);
  assert.throws(() => assertQuoteReady([{ description: "Móng", qty: 0 }]), /lớn hơn 0/);
  assert.doesNotThrow(() => assertQuoteReady([{ description: "Móng", qty: 12 }]));
  assert.throws(() => assertSurveyDeploy("dang_bao_gia", "CT-01"), /chốt báo giá/);
  assert.throws(() => assertSurveyDeploy("da_bao_gia", " "), /mã công trình/);
  assert.throws(() => assertSurveyDeploy("da_bao_gia", "CT-01", 0), /người theo dõi/);
  assert.doesNotThrow(() => assertSurveyDeploy("da_bao_gia", "CT-01", 1));
});

test("kỹ sư không thấy đơn giá, admin và người được cấp quyền mới thấy", () => {
  assert.equal(canSeeQuote("engineer", false), false);
  assert.equal(canSeeQuote("approver", false), false);
  assert.equal(canSeeQuote("approver", true), true);
  assert.equal(canSeeQuote("superadmin", false), true);
  assert.equal(canSeeQuote("admin", false), false);
  assert.equal(quoteLineAmount(12.5, 1000), 12500);
});

test("ngày lịch phải là ngày có thật", () => {
  assert.equal(isCalendarDay("2026-12-14"), true);
  assert.equal(isCalendarDay("2026-02-31"), false);
  assert.equal(isCalendarDay(""), false);
});

test("công trình đã chạy thì khóa tờ giá, và dòng trùng được nêu tên", () => {
  assert.equal(sheetsLocked("Preparing", "da_valid"), false);
  assert.equal(sheetsLocked("Open", "thuc_dia"), false);
  assert.equal(sheetsLocked("Open", "da_valid"), true);
  assert.equal(sheetsLocked("On Hold", "da_valid"), true);
  assert.deepEqual(sharedWorkNames(["Đào móng", "Mục A"], ["đào   móng", "Sơn"]), ["Đào móng"]);
});

test("báo cáo ngày, tuần và tháng bám vào ngày được chọn", () => {
  assert.deepEqual(reportRange("day", "2026-12-15"), { from: "2026-12-15", to: "2026-12-15" });
  assert.deepEqual(reportRange("week", "2026-12-15"), { from: "2026-12-14", to: "2026-12-20" });
  assert.deepEqual(reportRange("week", "2026-12-14"), { from: "2026-12-14", to: "2026-12-20" });
  assert.deepEqual(reportRange("month", "2026-12-15"), { from: "2026-12-01", to: "2026-12-31" });
});

test("công trình chuẩn bị chưa tính, chạy mới tính, tạm dừng thì ngừng tính", () => {
  const today = "2026-12-15";
  const preparing = projectPhase({ status: "Preparing", gate: "da_valid", expectedStart: "2026-12-01", today });
  assert.equal(preparing.code, "chuan_bi");
  assert.equal(preparing.label, "Đang chuẩn bị");
  assert.equal(projectShelfRank(preparing.code), 1);
  assert.equal(projectCounts(preparing.code), false);
  const running = projectPhase({ status: "Open", gate: "da_valid", expectedStart: "2026-12-15", today });
  assert.equal(projectCounts(running.code), true);
  const paused = projectPhase({ status: "On Hold", gate: "da_valid", expectedStart: "2026-12-01", today });
  assert.equal(paused.label, "Tạm dừng");
  assert.equal(projectCounts(paused.code), false);
  assert.equal(canStartRun({ start: "", end: "2026-12-20", heads: 1 }), "Cần ngày bắt đầu và ngày dự kiến kết thúc.");
  assert.equal(canStartRun({ start: "2026-12-20", end: "2026-12-01", heads: 1 }), "Ngày kết thúc không trước ngày bắt đầu.");
  assert.equal(canStartRun({ start: "2026-12-01", end: "2026-12-20", heads: 0 }), "Cần ít nhất một hạng mục trước khi chạy.");
  assert.equal(canStartRun({ start: "2026-12-01", end: "2026-12-20", heads: 2 }), "");
  assert.deepEqual(
    estimateWorkItems([
      { code: "DT/01", description: "Phần thô" },
      { code: "DT/01.01", description: "Đào móng" },
      { code: "DT/01.02", description: "  " },
    ]).map((line) => line.description),
    ["Đào móng"],
  );
});

test("chưa tới ngày bắt đầu thì dự án là sắp bắt đầu", () => {
  const today = "2026-12-15";
  assert.equal(projectPhase({ status: "Open", gate: "da_valid", expectedStart: "2026-12-20", today }).label, "Sắp bắt đầu");
  assert.equal(projectPhase({ status: "Open", gate: "da_valid", expectedStart: "2026-12-15", today }).label, "Đang triển khai");
  assert.equal(projectPhase({ status: "Open", gate: "thuc_dia", expectedStart: "2026-12-01", today }).label, "Đang thực địa");
  assert.equal(projectPhase({ status: "Open", gate: "cho_valid", expectedStart: null, today }).label, "Chờ xác nhận triển khai");
  assert.equal(projectPhase({ status: "Completed", gate: "da_valid", expectedStart: "2026-12-20", today }).label, "Hoàn thành");
});

test("công trình thực địa hoặc chờ triển khai chưa mở hạng mục cho kỹ sư", () => {
  const today = "2026-12-15";
  assert.equal(projectPhase({ status: "Preparing", gate: "thuc_dia", expectedStart: null, today }).code, "thuc_dia");
  assert.equal(projectPhase({ status: "Preparing", gate: "cho_valid", expectedStart: null, today }).code, "cho_valid");
  assert.equal(projectShelfRank("thuc_dia"), 1);
  assert.equal(canSeeSiteWork({ role: "engineer", duties: ["thi_cong"], status: "Preparing", gate: "thuc_dia" }), false);
  assert.equal(canSeeSiteWork({ role: "engineer", duties: ["thi_cong"], status: "Preparing", gate: "da_valid" }), false);
  assert.equal(canSeeSiteWork({ role: "engineer", duties: ["thi_cong"], status: "Open", gate: "da_valid" }), true);
  assert.equal(canSeeSiteWork({ role: "engineer", duties: ["quan_ly"], status: "Preparing", gate: "thuc_dia" }), true);
  assert.equal(canSeeRates("engineer", ["thi_cong"]), false);
  assert.equal(canSeeRates("engineer", ["bao_gia"]), true);
  assert.equal(canSeeRates("superadmin", []), true);
  assert.equal(canSeeRates("admin", []), false);
  assert.equal(canSeeRates("admin", ["bao_gia"]), true);
});

test("mở công trình thực địa hoặc chi tiết đều ở chuẩn bị, kỹ sư thực địa chưa vào sổ", () => {
  assert.deepEqual(openProjectPlan("thuc_dia"), { status: "Preparing", gate: "thuc_dia", addFieldEngineerAsMember: false });
  assert.deepEqual(openProjectPlan("truc_tiep"), { status: "Preparing", gate: "da_valid", addFieldEngineerAsMember: false });
  assert.equal(canStartRun({ start: "2026-12-01", end: "2026-12-20", heads: 2 }), "");
});

test("báo cáo ngày chỉ liệt kê công trình đã chạy", () => {
  assert.equal(listedForDayWork("Preparing", "thuc_dia"), false);
  assert.equal(listedForDayWork("Preparing", "cho_valid"), false);
  assert.equal(listedForDayWork("Preparing", "da_valid"), false);
  assert.equal(listedForDayWork("Open", "da_valid"), true);
});

test("đơn giá dự toán ẩn khi không có quyền báo giá", () => {
  assert.deepEqual(shownBoqMoney(false, 1500000, 3000000, 1500000), { rate: 0, planned_amount: 0, actual_amount: 0 });
  assert.deepEqual(shownBoqMoney(true, 1500000, 3000000, 1500000), { rate: 1500000, planned_amount: 3000000, actual_amount: 1500000 });
});
