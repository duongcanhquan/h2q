import * as XLSX from "xlsx";
import { quoteRollup, type QuoteCover, type QuoteIndirect, type QuoteLine } from "@/lib/construction/client-quote";

type Cell = string | number;
type Bucket = { name: string; subtotalRow: number };

export function buildClientQuoteBook(input: { title: string; cover: QuoteCover; indirect: QuoteIndirect; lines: QuoteLine[] }) {
  const laid = layCivil(input.lines);
  const civil = aoa(laid.rows);
  laid.formulas.forEach((item) => setFormula(civil, item.cell, item.formula));
  civil["!cols"] = widths([10, 46, 36, 10, 12, 16, 18, 16, 20, 16]);

  const summary = summarySheet(input.title, input.indirect, laid.buckets);
  const cover = coverSheet(input.cover, input.title, summary.grandRow);
  civil["A2"] = { t: "s", v: `Hạng mục công việc: ${input.title}` };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, cover, "Cover Page");
  XLSX.utils.book_append_sheet(book, summary.sheet, "Summary");
  XLSX.utils.book_append_sheet(book, civil, "Civil work");
  return book;
}

function layCivil(lines: QuoteLine[]) {
  const rows: Cell[][] = [
    ["Báo giá chi tiết"],
    [""],
    [],
    ["STT", "NỘI DUNG CÔNG VIỆC", "THÔNG SỐ KỸ THUẬT", "ĐV", "SỐ LƯỢNG", "Đơn giá vật liệu", "Thành tiền vật liệu", "Đơn giá nhân công", "Thành tiền nhân công", "TỔNG (VND)"],
    ["", "", "", "", "", "VND", "VND", "VND", "VND", ""],
  ];
  const formulas: { cell: string; formula: string }[] = [];
  const buckets: Bucket[] = [];
  let name = "Hạng mục";
  let itemStart = 0;
  lines.forEach((line, index) => {
    const row = rows.length + 1;
    if (line.kind !== "item") {
      name = line.description || name;
      itemStart = 0;
      rows.push([line.stt, line.description, "", "", "", "", "", "", "", ""]);
      return;
    }
    if (!itemStart) itemStart = row;
    rows.push([
      line.stt,
      line.description,
      line.spec,
      line.unit,
      Number(line.qty) || 0,
      Math.round(Number(line.materialRate) || 0),
      0,
      Math.round(Number(line.laborRate) || 0),
      0,
      0,
    ]);
    formulas.push({ cell: `G${row}`, formula: `ROUND(E${row}*F${row},0)` });
    formulas.push({ cell: `I${row}`, formula: `ROUND(E${row}*H${row},0)` });
    formulas.push({ cell: `J${row}`, formula: `G${row}+I${row}` });
    const next = lines[index + 1];
    if (!next || next.kind !== "item") {
      const subtotal = rows.length + 1;
      rows.push(["", name, "", "", "", "", "", "", "", 0]);
      formulas.push({ cell: `J${subtotal}`, formula: `SUM(J${itemStart}:J${row})` });
      buckets.push({ name, subtotalRow: subtotal });
      itemStart = 0;
    }
  });
  return { rows, formulas, buckets };
}

function summarySheet(title: string, indirect: QuoteIndirect, buckets: Bucket[]) {
  const rows: Cell[][] = [
    ["TỔNG HỢP BÁO GIÁ"],
    [`Hạng mục công việc: ${title}`],
    [],
    ["STT", "MÔ TẢ", "Đơn vị", "SL", "THÀNH TIỀN (VND)"],
    [],
    ["I", "CHI PHÍ TRỰC TIẾP", "", "", ""],
  ];
  const formulas: { cell: string; formula: string }[] = [];
  const directStart = rows.length + 1;
  buckets.forEach((bucket, index) => {
    const row = rows.length + 1;
    rows.push([String(index + 1), bucket.name, "Lot", 1, 0]);
    formulas.push({ cell: `E${row}`, formula: `'Civil work'!J${bucket.subtotalRow}` });
  });
  const directEnd = rows.length;
  const directRow = rows.length + 1;
  rows.push(["", "TỔNG CHI PHÍ TRỰC TIẾP", "", "", 0]);
  if (buckets.length) formulas.push({ cell: `E${directRow}`, formula: `SUM(E${directStart}:E${directEnd})` });
  rows.push([]);
  rows.push(["II", "INDIRECT COST", "", "", ""]);
  const extras: Cell[][] = [
    ["", "DESIGN", "Lot", 1, Math.round(indirect.design || 0)],
    ["1", "TRANSPORTATION FEE", "Lot", 1, Math.round(indirect.transport || 0)],
    ["2", "CUSTOM CLEARANCE", "Lot", 1, Math.round(indirect.customs || 0)],
    ["3", "INSURANCE", "Lot", 1, indirect.insuranceIncluded ? "Included" : Math.round(indirect.insurance || 0)],
    ["4", "DỰ PHÒNG", "Lot", 1, Math.round(indirect.contingency || 0)],
    ["5", "LỢI NHUẬN", "Lot", 1, Math.round(indirect.profit || 0)],
  ];
  const extraStart = rows.length + 1;
  rows.push(...extras);
  const extraEnd = extraStart + extras.length - 1;
  const indirectRow = rows.length + 1;
  rows.push(["", "TỔNG CHI PHÍ GIÁN TIẾP", "", "", 0]);
  formulas.push({ cell: `E${indirectRow}`, formula: `SUM(E${extraStart}:E${extraEnd})` });
  const vatRow = rows.length + 1;
  const vatRate = (Number(indirect.vatPercent) || 0) / 100;
  rows.push(["6", "THUẾ VAT", "Lot", vatRate, 0]);
  formulas.push({ cell: `E${vatRow}`, formula: `ROUND(E${directRow}*${vatRate},0)` });
  const grandRow = rows.length + 1;
  rows.push(["", "TỔNG CHI PHÍ", "", "", 0]);
  formulas.push({ cell: `E${grandRow}`, formula: `ROUND(E${directRow}+E${indirectRow}+E${vatRow},-3)` });
  const sheet = aoa(rows);
  formulas.forEach((item) => setFormula(sheet, item.cell, item.formula));
  sheet["!cols"] = widths([8, 42, 12, 10, 22]);
  return { sheet, grandRow };
}

function coverSheet(cover: QuoteCover, title: string, grandRow: number) {
  const rows: Cell[][] = [
    [],
    [cover.issuer || "H2Q Design & Construction"],
    [cover.issuerAddress || ""],
    [cover.issuerContact || ""],
    [],
    ["BÁO GIÁ"],
    ["Số", cover.number || ""],
    ["Ngày", cover.date || ""],
    ["Gửi tới", cover.client || ""],
    ["Mã số dự án", cover.number || ""],
    ["Tên công việc", cover.job || title],
    ["Địa chỉ", cover.address || ""],
    ["Điều khoản thanh toán", cover.payment || "Theo hợp đồng"],
    ["Hiệu lực báo giá", cover.validity || "30 days"],
    ["Tiến độ triển khai", cover.schedule || "30 days"],
    ["Ghi chú", cover.note || "Làm tròn đến hàng nghìn VND"],
    ["Submitted by", cover.submittedBy || ""],
    ["Được xác nhận bởi", cover.approvedBy || ""],
    [],
    ["TỔNG CHI PHÍ", "VND", 0, "(Đã bao gồm VAT)"],
  ];
  const sheet = aoa(rows);
  setFormula(sheet, "C20", `Summary!E${grandRow}`);
  sheet["!cols"] = widths([28, 18, 18, 24]);
  return sheet;
}

function aoa(rows: Cell[][]) {
  return XLSX.utils.aoa_to_sheet(rows);
}

function setFormula(sheet: XLSX.WorkSheet, cell: string, formula: string) {
  sheet[cell] = { t: "n", f: formula };
  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1:A1");
  const addr = XLSX.utils.decode_cell(cell);
  if (addr.r > range.e.r) range.e.r = addr.r;
  if (addr.c > range.e.c) range.e.c = addr.c;
  sheet["!ref"] = XLSX.utils.encode_range(range);
}

function widths(list: number[]) {
  return list.map((wch) => ({ wch }));
}

export function pricedDirect(lines: QuoteLine[]) {
  return lines.filter((line) => line.kind === "item").reduce((sum, line) => {
    const qty = Number(line.qty) || 0;
    return sum + Math.round(qty * (Number(line.materialRate) || 0)) + Math.round(qty * (Number(line.laborRate) || 0));
  }, 0);
}

export function previewGrand(lines: QuoteLine[], indirect: QuoteIndirect) {
  return quoteRollup(pricedDirect(lines), indirect).grand;
}
