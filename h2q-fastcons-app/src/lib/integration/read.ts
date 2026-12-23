export const PAGE_LIMIT = 100;

const STATUS_ALIAS: Record<string, string> = {
  open: "Open",
  preparing: "Preparing",
  completed: "Completed",
  "dang chay": "Open",
  "đang chạy": "Open",
  "da xong": "Completed",
  "đã xong": "Completed",
  "chuan bi": "Preparing",
  "chuẩn bị": "Preparing",
};

export function pageQuery(search: URLSearchParams) {
  const page = Math.max(1, Math.floor(Number(search.get("page")) || 1));
  const asked = Math.floor(Number(search.get("limit")) || 50);
  const limit = Math.min(PAGE_LIMIT, Math.max(1, asked));
  return { page, limit, from: (page - 1) * limit, to: page * limit - 1 };
}

export function projectStatus(value: string | null) {
  const raw = (value || "").trim();
  if (!raw) return "";
  return STATUS_ALIAS[raw.toLowerCase()] || raw;
}

export function daySpan(from: string, to: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return null;
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
  if (days > 62) return null;
  return days;
}

export function periodRange(period: string, from: string, to: string, today: string) {
  if (from || to) return daySpan(from, to) === null ? null : { from, to };
  if (period === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
  if (period === "week") {
    const start = new Date(`${today}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: today };
  }
  return { from: today, to: today };
}

export function hoChiMinhStamp(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value || "00";
  return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}:${pick("second")}+07:00`;
}

export function fileTypeOf(url: string) {
  let source = url;
  try {
    const parsed = new URL(url, "https://h2q.local");
    const key = parsed.searchParams.get("key");
    if (key) source = key;
  } catch {
    source = url;
  }
  const clean = source.split("?")[0].split("#")[0];
  const name = clean.slice(clean.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function progressPercent(lines: { planned: number; rate: number; done: number }[]) {
  let plannedValue = 0;
  let doneValue = 0;
  for (const line of lines) {
    const planned = Math.max(0, line.planned);
    const rate = Math.max(0, line.rate);
    const value = planned * rate;
    if (value <= 0) continue;
    plannedValue += value;
    doneValue += Math.min(Math.max(0, line.done), planned) * rate;
  }
  if (plannedValue <= 0) return null;
  return Math.round((doneValue / plannedValue) * 100);
}

export function countsTowardProgress(kind: string, approval: string) {
  if (approval !== "Approved" && approval !== "Pending Approval") return false;
  return kind !== "nghiem_thu";
}
