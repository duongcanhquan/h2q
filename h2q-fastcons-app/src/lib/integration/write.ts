import { sitePhotoKey } from "../storage/href.ts";

export type DiaryWrite = {
  projectId: string;
  reportDate: string;
  workDone: string;
  issues: string;
  nextPlan: string;
  remedy: string;
  weather: string;
  siteCondition: string;
  safetyStatus: string;
  manpower: number | null;
  quantity: number | null;
  taskId: string;
  imageUrls: string[];
  clientRequestId: string;
};

export type DiaryPatch = Partial<Omit<DiaryWrite, "projectId" | "clientRequestId">>;

function text(value: unknown) {
  return String(value ?? "").trim();
}

function day(value: unknown) {
  const raw = text(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
}

function count(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return Number.NaN;
  return Math.round(amount);
}

function urls(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter(Boolean);
}

export function parseDiaryWrite(body: unknown): { ok: true; value: DiaryWrite } | { ok: false; message: string } {
  const row = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const projectId = text(row.project_id || row.project);
  if (!projectId) return { ok: false, message: "Thiếu mã công trình." };
  const reportDate = day(row.report_date || row.date);
  if (!reportDate) return { ok: false, message: "Ngày nhật ký phải là YYYY-MM-DD." };
  const workDone = text(row.work_done || row.work_note);
  if (!workDone) return { ok: false, message: "Nhập việc đã làm." };
  const manpower = count(row.manpower ?? row.labour_count);
  if (Number.isNaN(manpower)) return { ok: false, message: "Số người phải là số." };
  const quantity = count(row.quantity);
  if (Number.isNaN(quantity)) return { ok: false, message: "Khối lượng phải là số." };
  return {
    ok: true,
    value: {
      projectId,
      reportDate,
      workDone,
      issues: text(row.issues || row.incident_note),
      nextPlan: text(row.next_plan || row.instruction_note),
      remedy: text(row.remedy || row.remedy_note),
      weather: text(row.weather),
      siteCondition: text(row.site_condition),
      safetyStatus: text(row.safety_status),
      manpower,
      quantity,
      taskId: text(row.task_id),
      imageUrls: urls(row.image_urls || row.photos),
      clientRequestId: text(row.client_request_id),
    },
  };
}

export function parseDiaryPatch(body: unknown): { ok: true; value: DiaryPatch } | { ok: false; message: string } {
  const row = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const next: DiaryPatch = {};
  if ("report_date" in row || "date" in row) {
    const reportDate = day(row.report_date || row.date);
    if (!reportDate) return { ok: false, message: "Ngày nhật ký phải là YYYY-MM-DD." };
    next.reportDate = reportDate;
  }
  if ("work_done" in row || "work_note" in row) {
    const workDone = text(row.work_done || row.work_note);
    if (!workDone) return { ok: false, message: "Nhập việc đã làm." };
    next.workDone = workDone;
  }
  if ("issues" in row || "incident_note" in row) next.issues = text(row.issues || row.incident_note);
  if ("next_plan" in row || "instruction_note" in row) next.nextPlan = text(row.next_plan || row.instruction_note);
  if ("remedy" in row || "remedy_note" in row) next.remedy = text(row.remedy || row.remedy_note);
  if ("weather" in row) next.weather = text(row.weather);
  if ("site_condition" in row) next.siteCondition = text(row.site_condition);
  if ("safety_status" in row) next.safetyStatus = text(row.safety_status);
  if ("manpower" in row || "labour_count" in row) {
    const manpower = count(row.manpower ?? row.labour_count);
    if (Number.isNaN(manpower)) return { ok: false, message: "Số người phải là số." };
    next.manpower = manpower;
  }
  if ("quantity" in row) {
    const quantity = count(row.quantity);
    if (Number.isNaN(quantity)) return { ok: false, message: "Khối lượng phải là số." };
    next.quantity = quantity;
  }
  if ("task_id" in row) next.taskId = text(row.task_id);
  if ("image_urls" in row || "photos" in row) next.imageUrls = urls(row.image_urls || row.photos);
  if (!Object.keys(next).length) return { ok: false, message: "Không có mục nhật ký để sửa." };
  return { ok: true, value: next };
}

export function integrationFileHref(url: string | null | undefined) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  const key = sitePhotoKey(raw) || (raw.startsWith("/api/integration/files?key=")
    ? decodeURIComponent(raw.slice("/api/integration/files?key=".length).split("&")[0] || "")
    : "");
  if (key && !key.includes("..") && !key.startsWith("/") && !key.includes("\\")) {
    return `/api/integration/files?key=${encodeURIComponent(key)}`;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.toString();
  } catch {
    return "";
  }
  return "";
}

export function storedDiaryUrl(url: string) {
  const href = integrationFileHref(url);
  if (!href) return "";
  if (href.startsWith("/api/integration/files?key=")) {
    const key = decodeURIComponent(href.slice("/api/integration/files?key=".length));
    return `/api/files?key=${encodeURIComponent(key)}`;
  }
  return href;
}
