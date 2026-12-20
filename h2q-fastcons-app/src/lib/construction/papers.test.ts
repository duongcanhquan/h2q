import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canEditGate,
  canEditPersonPapers,
  canSeePapers,
  canSeePayrollSafety,
  dayTaskIds,
  fillMissingIds,
  inferPaperKind,
  keepPaperFile,
  paperStatus,
  paperStatusLabel,
  pickPaperForKind,
  presentWorkerIds,
  papersProjectCode,
  trackCounts,
} from "./papers.ts";

test("giấy thiếu, sắp hết, hết hạn và đủ", () => {
  assert.equal(paperStatus(null, "2026-12-20"), "thieu");
  assert.equal(paperStatus({ number: "001", fileUrl: "", expiresOn: "2027-01-01" }, "2026-12-20"), "thieu");
  assert.equal(paperStatus({ number: "001", fileUrl: "https://x/a.jpg", expiresOn: "2026-12-19" }, "2026-12-20"), "het_han");
  assert.equal(paperStatus({ number: "001", fileUrl: "https://x/a.jpg", expiresOn: "2027-01-10" }, "2026-12-20"), "sap_het");
  assert.equal(paperStatus({ number: "001", fileUrl: "https://x/a.jpg", expiresOn: "2028-03-01" }, "2026-12-20"), "du");
  assert.equal(paperStatus({ number: "", fileUrl: "https://x/a.jpg", expiresOn: "" }, "2026-12-20"), "du");
  assert.equal(paperStatus({ number: "001", fileUrl: "", expiresOn: "" }, "2026-12-20"), "du");
});

test("tách quyền hồ sơ lương và giấy hiện trường", () => {
  assert.equal(canEditPersonPapers("engineer", ["nhan_su"]), true);
  assert.equal(canEditPersonPapers("engineer", ["an_toan"]), true);
  assert.equal(canEditPersonPapers("engineer", ["ke_toan_truong"]), false);
  assert.equal(canEditGate("engineer", ["nhan_su"]), false);
  assert.equal(canEditGate("engineer", ["an_toan"]), true);
  assert.equal(canSeePapers("engineer", ["quan_ly"]), true);
  assert.equal(canSeePapers("engineer", ["ke_toan"]), false);
  assert.equal(canSeePayrollSafety("engineer", ["ke_toan"]), false);
  assert.equal(canSeePayrollSafety("engineer", ["nhan_su"]), true);
});

test("nhãn trạng thái và đếm theo dõi không dựa vào màu", () => {
  assert.equal(paperStatusLabel("thieu"), "Thiếu");
  assert.equal(paperStatusLabel("sap_het"), "Sắp hết hạn");
  assert.equal(paperStatusLabel("het_han"), "Hết hạn");
  assert.equal(paperStatusLabel("du"), "Đủ");
  assert.deepEqual(trackCounts([
    { tracks: [{ status: "thieu" }, { status: "du" }] },
    { tracks: [{ status: "het_han" }, { status: "sap_het" }] },
  ]), { thieu: 1, sap_het: 1, het_han: 1, du: 1 });
});

test("giấy cũ chưa có loại vẫn nhận ra từ tên giấy", () => {
  assert.equal(inferPaperKind("", "CCCD"), "cccd");
  assert.equal(inferPaperKind("", "Khám sức khỏe"), "kham_suc_khoe");
  assert.equal(inferPaperKind("the_atvsld", "Giấy khác"), "the_atvsld");
  assert.equal(pickPaperForKind([
    { kind: "", title: "CCCD hết hạn", paper_no: "1", file_url: "a.jpg", expires_on: "2026-01-01" },
    { kind: "cccd", title: "CCCD", paper_no: "2", file_url: "b.jpg", expires_on: "2028-01-01" },
  ], "cccd")?.paper_no, "2");
  assert.equal(pickPaperForKind([
    { kind: "cccd", title: "CCCD", paper_no: "cu", issued_on: "2024-01-01", expires_on: "2026-01-01" },
    { kind: "cccd", title: "CCCD", paper_no: "moi", issued_on: "2026-06-01", expires_on: "" },
  ], "cccd")?.paper_no, "moi");
});

test("lưu lại giấy không gửi ảnh mới thì giữ ảnh cũ", () => {
  assert.equal(keepPaperFile("", "https://x/cu.jpg"), "https://x/cu.jpg");
  assert.equal(keepPaperFile("https://x/moi.jpg", "https://x/cu.jpg"), "https://x/moi.jpg");
  assert.equal(keepPaperFile("", ""), null);
});

test("lấy danh sách không tạo dòng trùng và không bịa giấy", () => {
  assert.deepEqual(fillMissingIds(["a"], ["a", "b"]), ["b"]);
  assert.deepEqual(fillMissingIds(["a"], []), []);
  assert.deepEqual(presentWorkerIds([{ workerId: "a", status: "Có mặt" }, { workerId: "b", status: "Vắng" }]), ["a"]);
  assert.deepEqual(presentWorkerIds([
    { workerId: "a", status: "Có mặt" },
    { workerId: "a", status: "Có mặt" },
    { workerId: "b", status: "Vắng" },
  ]), ["a"]);
  assert.deepEqual(dayTaskIds(["t1"], ["t1", "t2"]), ["t1"]);
  assert.deepEqual(dayTaskIds([], ["t2", "t3"]), ["t2", "t3"]);
});

test("hồ sơ cổng mở luôn công trình đầu nếu chưa chọn", () => {
  assert.equal(papersProjectCode("", [{ code: "CT-01" }, { code: "CT-02" }]), "CT-01");
  assert.equal(papersProjectCode("CT-02", [{ code: "CT-01" }, { code: "CT-02" }]), "CT-02");
  assert.equal(papersProjectCode("", []), "");
});
