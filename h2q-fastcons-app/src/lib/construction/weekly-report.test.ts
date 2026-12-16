import assert from "node:assert/strict";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { buildWeeklyBook, type WeeklySource } from "./weekly-report.ts";

const source: WeeklySource = {
  projectName: "Xây dựng nhà máy",
  customer: "Khách không được đứng ở hạng mục",
  requirement: "Xây dựng - Cơ điện",
  company: "CSC",
  summaryNote: "Đề xuất nghiệm thu phần đã xong.",
  from: "2026-12-03",
  to: "2026-12-04",
  tasks: [
    { id: "g1", code: "XD", subject: "Hạng mục Xây dựng", parentId: null, isGroup: true },
    { id: "t1", code: "CT-26-362", subject: "Vệ sinh thiết bị trần", parentId: "g1", isGroup: false, recoveryNote: "Sửa defect" },
  ],
  diaries: [
    {
      date: "2026-12-03",
      taskId: null,
      workNote: null,
      quantity: null,
      weather: "Nắng",
      siteCondition: "Tốt",
      safetyStatus: "Tốt",
      incidentNote: "Thiếu dây an toàn ở trần",
      instructionNote: null,
      images: [],
    },
    {
      date: "2026-12-03",
      taskId: "t1",
      workNote: "Vệ sinh hành lang",
      quantity: 10,
      weather: "Nắng",
      siteCondition: "Tốt",
      safetyStatus: "Tốt",
      incidentNote: null,
      instructionNote: null,
      images: ["https://files.example/a.jpg"],
    },
  ],
  attendance: [
    { date: "2026-12-03", crewId: "c1", workerId: "w1", status: "Có mặt" },
    { date: "2026-12-03", crewId: "c1", workerId: "w2", status: "Vắng" },
    { date: "2026-12-04", crewId: "c1", workerId: "w1", status: "Có mặt" },
  ],
  crews: [{ id: "c1", name: "CSC" }],
  boq: [{ id: "b1", taskId: "t1", plannedQty: 20 }],
  measurements: [
    { boqItemId: "b1", date: "2026-12-03", quantity: 10, entryKind: "thuc_hien", approval: "Approved" },
    { boqItemId: "b1", date: "2026-11-01", quantity: 4, entryKind: "thuc_hien", approval: "Approved" },
  ],
};

function book() {
  return buildWeeklyBook(source);
}

function grid(sheet: XLSX.WorkSheet) {
  return XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "", raw: true });
}

test("báo cáo tuần đúng cột của file mẫu và không lẫn khách hàng vào hạng mục", () => {
  const workbook = book();
  assert.deepEqual(workbook.SheetNames, ["Weekly report"]);
  const sheet = workbook.Sheets["Weekly report"];
  const rows = grid(sheet);
  assert.equal(rows[0][2], "DỰ ÁN");
  assert.equal(rows[0][3], "Xây dựng nhà máy");
  assert.equal(rows[1][2], "HẠNG MỤC");
  assert.equal(rows[1][3], "Xây dựng - Cơ điện");
  assert.equal(JSON.stringify(rows).includes("Khách không được đứng ở hạng mục"), false);
  assert.equal(rows[2][2], "Giai đoạn tuần");
  assert.equal(rows[2][3], "Từ");
  assert.equal(rows[2][4], "03/12/2026");
  assert.equal(rows[2][6], "Đến");
  assert.equal(rows[2][7], "04/12/2026");

  const flat = rows.map((row) => String(row[0] || ""));
  assert.ok(flat.includes("I./ CÔNG TÁC HIỆN TRƯỜNG"));
  assert.ok(flat.includes("1. CÔNG TÁC ĐÀO TẠO AN TOÀN VỆ SINH"));
  assert.ok(flat.includes("2. NHÂN LỰC CỦA NHÀ THẦU"));
  assert.ok(flat.includes("3/KHỐI LƯỢNG THỰC HIỆN CỦA NHÀ THẦU- ĐÁNH GIÁ TIẾN ĐỘ"));
  assert.ok(flat.includes("II./ Ý KIẾN, ĐỀ XUẤT NHÀ THẦU"));
  assert.ok(flat.some((line) => line.includes("Thiếu dây an toàn")));

  const labour = rows.findIndex((row) => row[0] === "NHÀ THẦU");
  assert.deepEqual(rows[labour].slice(0, 5), ["NHÀ THẦU", "Đơn vị", "Thứ 5", "Thứ 6", "Tổng tuần"]);
  assert.equal(rows[labour + 1][2], "03/12/2026");
  assert.equal(rows[labour + 1][3], "04/12/2026");
  const crew = rows[labour + 2];
  assert.equal(crew[0], "CSC");
  assert.equal(crew[1], "Người");
  assert.equal(crew[2], 1);
  assert.equal(crew[3], 1);
  const crewExcel = labour + 3;
  assert.equal(sheet[XLSX.utils.encode_cell({ r: labour + 3, c: 4 })]?.f, `SUM(E${crewExcel}:E${crewExcel})`);

  const work = rows.findIndex((row) => row[0] === "NỘI DUNG CÔNG VIỆC");
  assert.equal(rows[work][1], "MÃ GÓI THẦU");
  assert.equal(rows[work][2], "ĐÁNH GIÁ MỨC ĐỘ HOÀN THÀNH TRONG TUẦN (%)");
  assert.equal(rows[work][3], "LŨY KẾ HOÀN THÀNH HẠNG MỤC (%)");
  assert.equal(rows[work][4], "ĐÁNH GIÁ CÔNG VIỆC/TIẾN ĐỘ");
  assert.equal(rows[work][7], "KẾ HOẠCH CÔNG VIỆC TUẦN TỚI");
  const item = rows.findIndex((row) => row[0] === "Vệ sinh thiết bị trần");
  assert.equal(rows[item][1], "CT-26-362");
  assert.equal(rows[item][2], 0.5);
  assert.equal(rows[item][3], 0.7);
  assert.equal(String(rows[item][4]).includes("Vệ sinh hành lang"), true);
  assert.equal(String(rows[item][4]).includes("CT-26-362"), false);
  assert.equal(rows[item][7], "Sửa defect");
  assert.equal(rows[item - 2][0], "A) Hạng mục Xây dựng");
  assert.equal(rows[item - 1][0], "Nhà thầu CSC");

  const opinion = flat.indexOf("II./ Ý KIẾN, ĐỀ XUẤT NHÀ THẦU");
  assert.equal(rows[opinion + 1][0], "Đề xuất nghiệm thu phần đã xong.");
  const photo = rows.findIndex((row, index) => index > opinion && row[0] === "CT-26-362");
  assert.ok(photo > opinion);
  assert.equal(rows[photo][2], "");
  assert.equal(rows[photo + 1][0], "Vệ sinh hành lang");
  const link = sheet[XLSX.utils.encode_cell({ r: photo + 2, c: 0 })];
  assert.equal(link?.l?.Target, "https://files.example/a.jpg");
  assert.equal(link?.v, "Ảnh");
});
