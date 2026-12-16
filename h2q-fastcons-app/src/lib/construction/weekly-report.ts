import * as XLSX from "xlsx";

export type WeeklySource = {
  projectName: string;
  customer: string;
  requirement: string;
  company: string;
  summaryNote: string;
  from: string;
  to: string;
  tasks: { id: string; code: string; subject: string; parentId: string | null; isGroup: boolean; recoveryNote?: string | null }[];
  diaries: {
    date: string;
    taskId: string | null;
    workNote: string | null;
    quantity: number | null;
    weather: string | null;
    siteCondition: string | null;
    safetyStatus: string | null;
    incidentNote: string | null;
    instructionNote: string | null;
    images: string[];
  }[];
  attendance: { date: string; crewId: string | null; workerId: string; status: string | null }[];
  crews: { id: string; name: string }[];
  boq: { id: string; taskId: string | null; plannedQty: number }[];
  measurements: { boqItemId: string; date: string; quantity: number; entryKind: string; approval: string }[];
};

type Cell = string | number;
type Mark = { r: number; c: number; f?: string; z?: string; link?: string };

const PHOTO_COLS = [0, 2, 6];

export function buildWeeklyBook(source: WeeklySource) {
  const { rows, marks, merges } = layWeekly(source);
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  for (const mark of marks) {
    const addr = XLSX.utils.encode_cell({ r: mark.r, c: mark.c });
    const cell = sheet[addr] || { t: "s", v: "" };
    if (mark.f) {
      sheet[addr] = { t: "n", f: mark.f };
      continue;
    }
    if (mark.z && cell.t === "n") cell.z = mark.z;
    if (mark.link) cell.l = { Target: mark.link };
    sheet[addr] = cell;
  }
  const width = [55, 18, 38, 36, 42, 16, 16, 36, 18, 16];
  const cols = rows[0]?.length || width.length;
  sheet["!cols"] = Array.from({ length: cols }, (_, index) => ({ wch: width[index] || 14 }));
  sheet["!merges"] = merges;
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Weekly report");
  return book;
}

function layWeekly(source: WeeklySource) {
  const dates = eachDate(source.from, source.to);
  const cols = Math.max(10, 2 + dates.length + 1);
  const rows: Cell[][] = [];
  const marks: Mark[] = [];
  const merges: XLSX.Range[] = [];
  const blank = () => Array.from({ length: cols }, () => "" as Cell);
  const add = (cells: Cell[]) => {
    const line = blank();
    cells.forEach((cell, index) => {
      if (index < cols) line[index] = cell;
    });
    rows.push(line);
    return rows.length - 1;
  };

  const scope = cleanScope(source.requirement) || groupTitles(source).join(" - ");
  add(["", "", "DỰ ÁN", source.projectName]);
  add(["", "", "HẠNG MỤC", scope]);
  add(["", "", "Giai đoạn tuần", "Từ", vnDate(source.from), "", "Đến", vnDate(source.to)]);
  add([]);
  add(["I./ CÔNG TÁC HIỆN TRƯỜNG"]);
  add(["1. CÔNG TÁC ĐÀO TẠO AN TOÀN VỆ SINH"]);
  add([]);
  add(["Nội dung đào tạo an toàn:"]);
  for (const line of safetyLines(source)) add([line]);
  add([]);
  add(["2. NHÂN LỰC CỦA NHÀ THẦU"]);
  add([]);
  add(["NHÀ THẦU", "Đơn vị", ...dates.map(weekday), "Tổng tuần"]);
  add(["", "", ...dates.map(vnDate)]);
  const crews = crewRows(source, dates);
  const crewStart = rows.length;
  for (const crew of crews) add([crew.name, "Người", ...crew.counts]);
  const crewEnd = rows.length - 1;
  const totalRow = add(["TỔNG"]);
  const totalCol = 2 + dates.length;
  for (let row = crewStart; row <= crewEnd; row += 1) {
    marks.push({ r: row, c: totalCol, f: `SUM(${col(2)}${row + 1}:${col(totalCol - 1)}${row + 1})` });
  }
  for (let column = 2; column <= totalCol; column += 1) {
    marks.push({ r: totalRow, c: column, f: `SUM(${col(column)}${crewStart + 1}:${col(column)}${crewEnd + 1})` });
  }

  add([]);
  add(["3/KHỐI LƯỢNG THỰC HIỆN CỦA NHÀ THẦU- ĐÁNH GIÁ TIẾN ĐỘ"]);
  add([]);
  const head = add([
    "NỘI DUNG CÔNG VIỆC",
    "MÃ GÓI THẦU",
    "ĐÁNH GIÁ MỨC ĐỘ HOÀN THÀNH TRONG TUẦN (%)",
    "LŨY KẾ HOÀN THÀNH HẠNG MỤC (%)",
    "ĐÁNH GIÁ CÔNG VIỆC/TIẾN ĐỘ",
    "",
    "",
    "KẾ HOẠCH CÔNG VIỆC TUẦN TỚI",
  ]);
  merges.push(span(head, 4, 6), span(head, 7, 9));
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  workGroups(source).forEach((group, index) => {
    add([`${letters[index] || String(index + 1)}) ${group.title}`]);
    if (source.company.trim()) add([`Nhà thầu ${source.company.trim()}`]);
    for (const line of group.lines) {
      const row = add([line.name, line.code, line.week ?? "", line.total ?? "", line.review, "", "", line.next]);
      if (typeof line.week === "number") marks.push({ r: row, c: 2, z: "0%" });
      if (typeof line.total === "number") marks.push({ r: row, c: 3, z: "0%" });
      merges.push(span(row, 4, 6), span(row, 7, 9));
    }
  });

  add([]);
  add(["II./ Ý KIẾN, ĐỀ XUẤT NHÀ THẦU"]);
  add([opinion(source)]);
  const photos = photoRows(source);
  if (photos.length) {
    add([]);
    for (let index = 0; index < photos.length; index += 3) {
      const chunk = photos.slice(index, index + 3);
      const codeRow = blank();
      const captionRow = blank();
      const linkRow = blank();
      chunk.forEach((photo, slot) => {
        const column = PHOTO_COLS[slot];
        codeRow[column] = photo.code;
        captionRow[column] = photo.caption;
        linkRow[column] = "Ảnh";
      });
      const row = rows.length;
      rows.push(codeRow, captionRow, linkRow);
      chunk.forEach((photo, slot) => marks.push({ r: row + 2, c: PHOTO_COLS[slot], link: photo.url }));
      add([]);
    }
  }
  return { rows, marks, merges };
}

function workGroups(source: WeeklySource) {
  const taskOf = new Map(source.tasks.map((task) => [task.id, task]));
  const planned = new Map<string, number>();
  const taskOfBoq = new Map<string, string | null>();
  for (const item of source.boq) {
    taskOfBoq.set(item.id, item.taskId);
    if (!item.taskId) continue;
    planned.set(item.taskId, (planned.get(item.taskId) || 0) + (Number(item.plannedQty) || 0));
  }
  const weekQty = new Map<string, number>();
  const cumQty = new Map<string, number>();
  for (const slip of source.measurements) {
    const taskId = taskOfBoq.get(slip.boqItemId);
    if (!taskId) continue;
    if (!countsAsDone(slip.entryKind, slip.approval)) continue;
    const day = dayOf(slip.date);
    const qty = Number(slip.quantity) || 0;
    if (day <= source.to) cumQty.set(taskId, (cumQty.get(taskId) || 0) + qty);
    if (day >= source.from && day <= source.to) weekQty.set(taskId, (weekQty.get(taskId) || 0) + qty);
  }
  const notes = new Map<string, string[]>();
  const active = new Set<string>();
  for (const row of source.diaries) {
    const day = dayOf(row.date);
    if (day < source.from || day > source.to || !row.taskId) continue;
    if (row.workNote?.trim()) {
      const list = notes.get(row.taskId) || [];
      list.push(row.workNote.trim());
      notes.set(row.taskId, list);
      active.add(row.taskId);
    }
    if (row.quantity) active.add(row.taskId);
    if (row.images.some(Boolean)) active.add(row.taskId);
  }
  for (const [taskId, qty] of weekQty) if (qty) active.add(taskId);

  const groups = new Map<string, { title: string; lines: { name: string; code: string; week: number | null; total: number | null; review: string; next: string }[] }>();
  const ordered = [...active].sort((a, b) => (taskOf.get(a)?.code || "").localeCompare(taskOf.get(b)?.code || "", "vi"));
  for (const taskId of ordered) {
    const task = taskOf.get(taskId);
    if (!task || task.isGroup) continue;
    const parent = task.parentId ? taskOf.get(task.parentId) : undefined;
    const key = parent?.id || "hang-muc";
    const group = groups.get(key) || { title: parent?.subject || "Hạng mục", lines: [] };
    const plan = planned.get(taskId) || 0;
    group.lines.push({
      name: task.subject,
      code: task.code,
      week: plan > 0 ? round4((weekQty.get(taskId) || 0) / plan) : null,
      total: plan > 0 ? round4((cumQty.get(taskId) || 0) / plan) : null,
      review: (notes.get(taskId) || []).join("\n"),
      next: task.recoveryNote?.trim() || "",
    });
    groups.set(key, group);
  }
  return [...groups.values()];
}

function crewRows(source: WeeklySource, dates: string[]) {
  const names = new Map(source.crews.map((crew) => [crew.id, crew.name]));
  const buckets = new Map<string, Map<string, Set<string>>>();
  for (const row of source.attendance) {
    const day = dayOf(row.date);
    if (day < source.from || day > source.to || row.status === "Vắng") continue;
    const key = row.crewId || "hien-truong";
    const days = buckets.get(key) || new Map<string, Set<string>>();
    const people = days.get(day) || new Set<string>();
    people.add(row.workerId);
    days.set(day, people);
    buckets.set(key, days);
  }
  const rows = [...buckets.entries()].map(([id, days]) => ({
    name: names.get(id) || "Hiện trường",
    counts: dates.map((date) => days.get(date)?.size || 0),
  }));
  rows.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return rows.length ? rows : [{ name: "Hiện trường", counts: dates.map(() => 0) }];
}

function safetyLines(source: WeeklySource) {
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const row of source.diaries) {
    const day = dayOf(row.date);
    if (day < source.from || day > source.to) continue;
    const bits: string[] = [];
    if (row.incidentNote?.trim()) bits.push(row.incidentNote.trim());
    if (row.safetyStatus && row.safetyStatus !== "Tốt") bits.push(`An toàn: ${row.safetyStatus}`);
    if (row.siteCondition && row.siteCondition !== "Tốt") bits.push(`Hiện trường: ${row.siteCondition}`);
    for (const bit of bits) {
      const line = `- ${vnDate(day)} ${bit}`;
      if (seen.has(line)) continue;
      seen.add(line);
      lines.push(line);
    }
  }
  return lines.length ? lines : ["- An toàn trong kỳ: Tốt."];
}

function photoRows(source: WeeklySource) {
  const taskOf = new Map(source.tasks.map((task) => [task.id, task]));
  const photos: { code: string; caption: string; url: string }[] = [];
  for (const row of source.diaries) {
    const day = dayOf(row.date);
    if (day < source.from || day > source.to) continue;
    const task = row.taskId ? taskOf.get(row.taskId) : undefined;
    for (const url of row.images) {
      if (!url) continue;
      photos.push({ code: task?.code || source.projectName, caption: row.workNote?.trim() || task?.subject || "Ảnh hiện trường", url });
    }
  }
  return photos;
}

function opinion(source: WeeklySource) {
  if (source.summaryNote.trim()) return source.summaryNote.trim();
  const notes = source.diaries
    .filter((row) => !row.taskId && row.instructionNote?.trim() && dayOf(row.date) >= source.from && dayOf(row.date) <= source.to)
    .map((row) => row.instructionNote!.trim());
  return [...new Set(notes)].join("\n");
}

function groupTitles(source: WeeklySource) {
  return source.tasks.filter((task) => task.isGroup && task.subject.trim()).map((task) => task.subject.trim());
}

function cleanScope(value: string) {
  const text = value.trim();
  if (!text || text.includes("\n") || text.length > 160) return "";
  return text;
}

function eachDate(from: string, to: string) {
  const dates: string[] = [];
  let cursor = dayOf(from);
  const end = dayOf(to);
  while (cursor <= end && dates.length < 63) {
    dates.push(cursor);
    cursor = nextDate(cursor);
  }
  return dates;
}

function nextDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return next.toISOString().slice(0, 10);
}

function dayOf(value: string) {
  return String(value).slice(0, 10);
}

function vnDate(iso: string) {
  const [year, month, day] = dayOf(iso).split("-");
  return `${day}/${month}/${year}`;
}

const WEEKDAY = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function weekday(iso: string) {
  return WEEKDAY[new Date(`${dayOf(iso)}T12:00:00+07:00`).getDay()] || "";
}

function countsAsDone(kind: string, approval: string) {
  if (approval !== "Approved" && approval !== "Pending Approval") return false;
  return kind !== "nghiem_thu";
}

function round4(value: number) {
  return Math.round(value * 10000) / 10000;
}

function col(index: number) {
  return XLSX.utils.encode_col(index);
}

function span(row: number, start: number, end: number): XLSX.Range {
  return { s: { r: row, c: start }, e: { r: row, c: end } };
}
