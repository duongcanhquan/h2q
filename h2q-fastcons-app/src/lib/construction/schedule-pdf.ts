import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type SchedulePdfTask = {
  code: string;
  subject: string;
  depth: number;
  visualGroup: boolean;
  plannedStart: string | null;
  plannedEnd: string | null;
  days: number | null;
  mark: string;
  lateDays: number;
  arrowStart: string | null;
  arrowEnd: string | null;
  arrowColor: string | null;
  incomplete: boolean;
};

const PAGE = { width: 1190.55, height: 841.89 };
const MARGIN = 22;
const DAY_W = 16;

export function pageArrowSpan(pageDays: string[], arrowStart: string | null, arrowEnd: string | null): { from: number; to: number } | null {
  if (!arrowStart || !arrowEnd || !pageDays.length) return null;
  if (arrowEnd < pageDays[0] || arrowStart > pageDays[pageDays.length - 1]) return null;
  const from = pageDays.findIndex((day) => day >= arrowStart);
  let to = -1;
  for (let index = pageDays.length - 1; index >= 0; index -= 1) {
    if (pageDays[index] <= arrowEnd) {
      to = index;
      break;
    }
  }
  if (from < 0 || to < 0 || from > to) return null;
  return { from, to };
}

export async function buildSchedulePdf(input: {
  projectName: string;
  projectCode: string;
  days: string[];
  tasks: SchedulePdfTask[];
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(readFileSync(join(process.cwd(), "src/fonts/NotoSans-Regular.ttf")));
  const bold = await doc.embedFont(readFileSync(join(process.cwd(), "src/fonts/NotoSans-Bold.ttf")));
  const dayChunks = chunkDays(input.days, 28);
  const rowChunks = chunkRows(input.tasks, 32);
  for (const days of dayChunks.length ? dayChunks : [[]]) {
    for (const tasks of rowChunks.length ? rowChunks : [[]]) {
      const page = doc.addPage([PAGE.width, PAGE.height]);
      drawPage(page, regular, bold, { ...input, tasks }, days);
    }
  }
  return doc.save();
}

function drawPage(
  page: PDFPage,
  regular: PDFFont,
  bold: PDFFont,
  input: { projectName: string; projectCode: string; tasks: SchedulePdfTask[] },
  days: string[],
) {
  const left = MARGIN;
  let y = PAGE.height - MARGIN - 8;
  page.drawText("TIẾN ĐỘ THI CÔNG", { x: left, y, size: 16, font: bold, color: rgb(0.06, 0.09, 0.16) });
  y -= 18;
  page.drawText(`Gói thầu: ${input.projectName}`, { x: left, y, size: 11, font: regular, color: rgb(0.2, 0.25, 0.33) });
  y -= 16;

  const cols = { stt: 72, name: 280, start: 62, end: 62, days: 40, status: 78 };
  const info = cols.stt + cols.name + cols.start + cols.end + cols.days + cols.status;
  const dayW = DAY_W;
  const rowH = 18;
  const headH = 16;

  drawHeader(page, bold, left, y, cols, days, dayW, headH);
  y -= headH * 2;

  for (const task of input.tasks) {
    drawRow(page, regular, bold, left, y, cols, days, dayW, rowH, task);
    y -= rowH;
  }

  y = MARGIN + 28;
  page.drawText("Ghi chú:", { x: left, y, size: 9, font: bold, color: rgb(0.2, 0.25, 0.33) });
  page.drawText("- Ngày trên bảng là ngày dự kiến. Tiến độ thi công tính từ khi nhà máy chính thức phát hành.", { x: left, y: y - 12, size: 8, font: regular, color: rgb(0.2, 0.25, 0.33) });
  page.drawText("- Ngày trên bảng không gồm ngày nghỉ lễ, tết, mưa bão.", { x: left, y: y - 22, size: 8, font: regular, color: rgb(0.2, 0.25, 0.33) });
}

function drawHeader(
  page: PDFPage,
  bold: PDFFont,
  left: number,
  y: number,
  cols: { stt: number; name: number; start: number; end: number; days: number; status: number },
  days: string[],
  dayW: number,
  headH: number,
) {
  const yellow = rgb(1, 1, 0);
  const info = cols.stt + cols.name + cols.start + cols.end + cols.days + cols.status;
  page.drawRectangle({ x: left, y: y - headH * 2, width: info + dayW * days.length, height: headH * 2, color: yellow });
  const labels = [
    [left, cols.stt, "STT"],
    [left + cols.stt, cols.name, "Tên công việc"],
    [left + cols.stt + cols.name, cols.start, "Bắt đầu"],
    [left + cols.stt + cols.name + cols.start, cols.end, "Kết thúc"],
    [left + cols.stt + cols.name + cols.start + cols.end, cols.days, "Số ngày"],
    [left + cols.stt + cols.name + cols.start + cols.end + cols.days, cols.status, "Trạng thái"],
  ] as const;
  for (const [x, w, text] of labels) {
    page.drawText(text, { x: x + 3, y: y - 12, size: 8, font: bold, color: rgb(0.06, 0.09, 0.16) });
    page.drawRectangle({ x, y: y - headH * 2, width: w, height: headH * 2, borderColor: rgb(0.4, 0.45, 0.5), borderWidth: 0.4 });
  }
  let x = left + info;
  let month = "";
  for (const day of days) {
    const key = day.slice(0, 7);
    if (key !== month) {
      month = key;
      page.drawText(`Th${Number(day.slice(5, 7))}`, { x: x + 2, y: y - 11, size: 7, font: bold, color: rgb(0.06, 0.09, 0.16) });
    }
    page.drawText(String(Number(day.slice(8))), { x: x + 2, y: y - headH - 11, size: 7, font: bold, color: rgb(0.06, 0.09, 0.16) });
    page.drawRectangle({ x, y: y - headH * 2, width: dayW, height: headH * 2, borderColor: rgb(0.4, 0.45, 0.5), borderWidth: 0.3 });
    x += dayW;
  }
}

function drawRow(
  page: PDFPage,
  regular: PDFFont,
  bold: PDFFont,
  left: number,
  y: number,
  cols: { stt: number; name: number; start: number; end: number; days: number; status: number },
  days: string[],
  dayW: number,
  rowH: number,
  task: SchedulePdfTask,
) {
  const font = task.visualGroup ? bold : regular;
  const info = cols.stt + cols.name + cols.start + cols.end + cols.days + cols.status;
  page.drawText(fit(font, oneLine(task.code), cols.stt - 6, 8), { x: left + 3, y: y - 13, size: 8, font, color: rgb(0.06, 0.09, 0.16) });
  page.drawText(fit(font, oneLine(task.subject), cols.name - 8 - task.depth * 8, 8), { x: left + cols.stt + 3 + task.depth * 8, y: y - 13, size: 8, font, color: rgb(0.06, 0.09, 0.16) });
  page.drawText(showDay(task.plannedStart), { x: left + cols.stt + cols.name + 3, y: y - 13, size: 7, font: regular, color: rgb(0.06, 0.09, 0.16) });
  page.drawText(showDay(task.plannedEnd), { x: left + cols.stt + cols.name + cols.start + 3, y: y - 13, size: 7, font: regular, color: rgb(0.06, 0.09, 0.16) });
  page.drawText(task.days == null ? "—" : String(task.days), { x: left + cols.stt + cols.name + cols.start + cols.end + 8, y: y - 13, size: 8, font: regular, color: rgb(0.06, 0.09, 0.16) });
  page.drawText(fit(regular, statusText(task), cols.status - 6, 7), { x: left + cols.stt + cols.name + cols.start + cols.end + cols.days + 3, y: y - 13, size: 7, font: regular, color: rgb(0.06, 0.09, 0.16) });
  page.drawRectangle({ x: left, y: y - rowH, width: info, height: rowH, borderColor: rgb(0.7, 0.74, 0.78), borderWidth: 0.3 });

  const span = task.incomplete ? null : pageArrowSpan(days, task.arrowStart, task.arrowEnd);
  let x = left + info;
  days.forEach((day, index) => {
    page.drawRectangle({
      x,
      y: y - rowH,
      width: dayW,
      height: rowH,
      color: weekend(day) ? rgb(0.93, 0.94, 0.96) : rgb(1, 1, 1),
      borderColor: rgb(0.82, 0.85, 0.88),
      borderWidth: 0.3,
    });
    if (span && index >= span.from && index <= span.to) {
      const color = hex(task.arrowColor || "#00B0F0");
      const last = index === span.to && days[index] === task.arrowEnd;
      page.drawRectangle({ x: x + 1, y: y - rowH + 5, width: Math.max(2, last ? dayW - 8 : dayW - 2), height: 8, color });
      if (last) {
        page.drawSvgPath(`M 0 0 L 7 4 L 0 8 Z`, { x: x + dayW - 8, y: y - 5, color });
      }
    }
    x += dayW;
  });
  if (task.incomplete) {
    page.drawText("Chưa đủ ngày", { x: left + info + 3, y: y - 13, size: 7, font: regular, color: rgb(0.4, 0.45, 0.5) });
  }
}

function chunkDays(days: string[], size: number) {
  if (!days.length) return [[] as string[]];
  const chunks: string[][] = [];
  for (let i = 0; i < days.length; i += size) chunks.push(days.slice(i, i + size));
  return chunks;
}

function chunkRows(tasks: SchedulePdfTask[], size: number) {
  if (!tasks.length) return [[] as SchedulePdfTask[]];
  const chunks: SchedulePdfTask[][] = [];
  for (let i = 0; i < tasks.length; i += size) chunks.push(tasks.slice(i, i + size));
  return chunks;
}

function oneLine(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function statusText(task: SchedulePdfTask) {
  if (task.incomplete) return "Chưa đủ ngày";
  if (task.mark === "xong" && task.lateDays) return `Xong, muộn ${task.lateDays} ngày`;
  if (task.mark === "tre") return `Trễ ${task.lateDays} ngày`;
  if (task.mark === "xong") return "Xong";
  if (task.mark === "dung_han") return "Đúng hạn";
  return "Chưa lập kế hoạch";
}

function fit(font: PDFFont, text: string, width: number, size: number) {
  if (font.widthOfTextAtSize(text, size) <= width) return text;
  let cut = text;
  while (cut.length > 1 && font.widthOfTextAtSize(`${cut}…`, size) > width) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function showDay(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function weekend(day: string) {
  const week = new Date(`${day}T00:00:00Z`).getUTCDay();
  return week === 0 || week === 6;
}

function hex(value: string) {
  const raw = value.replace("#", "");
  return rgb(parseInt(raw.slice(0, 2), 16) / 255, parseInt(raw.slice(2, 4), 16) / 255, parseInt(raw.slice(4, 6), 16) / 255);
}
