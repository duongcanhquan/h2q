import { scheduleMark } from "./rules.ts";

export type GanttTask = {
  id: string;
  code: string;
  subject: string;
  parentId: string | null;
  isGroup: boolean;
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  delayReason: string | null;
  recoveryNote: string | null;
};

export const ARROW_COLOR = {
  dung_han: "#00B0F0",
  xong: "#16A34A",
  tre: "#DC2626",
} as const;

export function inclusiveDays(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  return Math.round((utcDay(end) - utcDay(start)) / 86_400_000) + 1;
}

export function compareTaskCode(a: string, b: string): number {
  const left = codeParts(a);
  const right = codeParts(b);
  const n = Math.max(left.length, right.length);
  for (let i = 0; i < n; i += 1) {
    const x = left[i];
    const y = right[i];
    if (x == null) return -1;
    if (y == null) return 1;
    if (typeof x === "number" && typeof y === "number") {
      if (x !== y) return x - y;
      continue;
    }
    const xs = String(x);
    const ys = String(y);
    if (xs !== ys) return xs.localeCompare(ys, "vi");
  }
  return 0;
}

export function childrenToAttach(parentId: string, all: GanttTask[]): GanttTask[] {
  return all.filter((row) => !row.parentId && row.id !== parentId && resolveParentId(row, all) === parentId);
}

export function resolveParentId(task: GanttTask, all: GanttTask[]): string | null {
  if (task.parentId && all.some((row) => row.id === task.parentId)) return task.parentId;
  let best: GanttTask | null = null;
  for (const row of all) {
    if (row.id === task.id || !row.code) continue;
    if (task.code.startsWith(`${row.code}.`) || task.code.startsWith(`${row.code}/`)) {
      if (!best || row.code.length > best.code.length) best = row;
    }
  }
  return best?.id || null;
}

export function orderGanttTasks(all: GanttTask[]): (GanttTask & { parentId: string | null; depth: number; visualGroup: boolean })[] {
  const resolved = all.map((task) => ({ ...task, parentId: resolveParentId(task, all) }));
  const children = new Map<string, typeof resolved>();
  for (const task of resolved) {
    if (!task.parentId) continue;
    const list = children.get(task.parentId) || [];
    list.push(task);
    children.set(task.parentId, list);
  }
  for (const list of children.values()) list.sort((a, b) => compareTaskCode(a.code, b.code));
  const roots = resolved.filter((task) => !task.parentId || !resolved.some((row) => row.id === task.parentId));
  roots.sort((a, b) => compareTaskCode(a.code, b.code));
  const out: (GanttTask & { parentId: string | null; depth: number; visualGroup: boolean })[] = [];
  const walk = (task: (typeof resolved)[number], depth: number) => {
    const kids = children.get(task.id) || [];
    out.push({
      ...task,
      depth,
      visualGroup: Boolean(task.isGroup) || kids.length > 0,
    });
    for (const kid of kids) walk(kid, depth + 1);
  };
  for (const root of roots) walk(root, 0);
  return out;
}

export const GANTT_DAY_CAP = 800;

export function ganttDays(tasks: GanttTask[], today: string): string[] {
  return ganttCalendar(tasks, today).days;
}

export function ganttCalendar(tasks: GanttTask[], today: string): { days: string[]; overflow: string[] } {
  const dates = tasks.flatMap((task) => [task.plannedStart, task.plannedEnd, task.actualStart, task.actualEnd]).filter((day): day is string => Boolean(day));
  if (!dates.length) return { days: monthDays(today), overflow: [] };
  dates.sort();
  const start = addDays(dates[0], -1);
  const end = addDays(dates[dates.length - 1], 1);
  const span = inclusiveDays(start, end) || 0;
  if (span > GANTT_DAY_CAP) {
    const mid = clusterCenter(dates);
    const overflow = tasks
      .filter((task) => [task.plannedStart, task.plannedEnd, task.actualStart, task.actualEnd].some((day) => day && Math.abs((utcDay(day) - utcDay(mid)) / 86_400_000) > GANTT_DAY_CAP / 2))
      .map((task) => task.code);
    const kept = tasks.filter((task) => !overflow.includes(task.code));
    const keptDates = kept.flatMap((task) => [task.plannedStart, task.plannedEnd, task.actualStart, task.actualEnd]).filter((day): day is string => Boolean(day));
    if (!keptDates.length) return { days: monthDays(today), overflow };
    keptDates.sort();
    return { days: spanDays(addDays(keptDates[0], -1), addDays(keptDates[keptDates.length - 1], 1)), overflow };
  }
  return { days: spanDays(start, end), overflow: [] };
}

export function ganttArrow(
  task: GanttTask,
  today: string,
): { start: string; end: string; color: string; incomplete: boolean } | { start: null; end: null; color: null; incomplete: true } {
  if (!task.plannedStart || !task.plannedEnd) {
    return { start: null, end: null, color: null, incomplete: true };
  }
  const mark = scheduleMark({ plannedEnd: task.plannedEnd, actualEnd: task.actualEnd }, today).mark;
  const color = mark === "xong" ? ARROW_COLOR.xong : mark === "tre" ? ARROW_COLOR.tre : ARROW_COLOR.dung_han;
  return { start: task.plannedStart, end: task.plannedEnd, color, incomplete: false };
}

function codeParts(code: string): (string | number)[] {
  return (code.match(/\d+|\D+/g) || [code]).map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

function utcDay(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function addDays(iso: string, amount: number): string {
  const next = new Date(utcDay(iso) + amount * 86_400_000);
  const year = String(next.getUTCFullYear()).padStart(4, "0");
  const month = String(next.getUTCMonth() + 1).padStart(2, "0");
  const day = String(next.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function spanDays(start: string, end: string): string[] {
  const days: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

function clusterCenter(dates: string[]): string {
  let best = dates[0];
  let bestCount = 0;
  for (const day of dates) {
    const count = dates.filter((other) => Math.abs((utcDay(other) - utcDay(day)) / 86_400_000) <= GANTT_DAY_CAP / 2).length;
    if (count > bestCount) {
      best = day;
      bestCount = count;
    }
  }
  return best;
}

function monthDays(today: string): string[] {
  const [year, month] = today.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: last }, (_, index) => `${year}-${String(month).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`);
}
