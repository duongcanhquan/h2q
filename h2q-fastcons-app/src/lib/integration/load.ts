import { buildWeeklyBook, type WeeklySource } from "@/lib/construction/weekly-report";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DiaryRecord } from "@/lib/supabase/database.types";
import { countsTowardProgress, fileTypeOf, hoChiMinhStamp, progressPercent } from "@/lib/integration/read";
import { integrationFileHref, storedDiaryUrl, type DiaryPatch, type DiaryWrite } from "@/lib/integration/write";
import { shrinkImage } from "@/lib/media/shrink";

type Db = ReturnType<typeof createSupabaseAdmin>;

type ProjectRaw = {
  id: string;
  code: string;
  name: string;
  customer: string | null;
  site_address: string | null;
  status: string;
  expected_start_date: string | null;
  expected_end_date: string | null;
  created_at: string;
  lead_id?: string | null;
  company?: string | null;
  requirement?: string | null;
  summary_note?: string | null;
};

const PROJECT_COLUMNS = "id, code, name, customer, site_address, status, expected_start_date, expected_end_date, created_at, lead_id, company, requirement, summary_note";

export type IntegrationProject = {
  id: string;
  code: string;
  name: string;
  client: string;
  location: string;
  status: string;
  progress_percent: number | null;
  manager: string;
  start_date: string | null;
  end_date: string | null;
  updated_at: string | null;
};

export type IntegrationPhoto = { url: string; caption: string; taken_at: string | null };

export type IntegrationReport = {
  id: string;
  project_id: string;
  project_name: string;
  report_date: string;
  author: string;
  work_done: string;
  issues: string;
  next_plan: string;
  remedy: string;
  weather: string;
  site_condition: string;
  safety_status: string;
  quantity: number | null;
  task_id: string | null;
  manpower: number | null;
  status: string;
  created_at: string | null;
  updated_at: string | null;
  photos: IntegrationPhoto[];
};

export type IntegrationDocument = {
  id: string;
  project_id: string;
  name: string;
  category: string;
  file_type: string;
  file_size: null;
  uploaded_by: string;
  uploaded_at: string | null;
  download_url: string;
};

async function namesOf(db: Db, ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  const map = new Map<string, string>();
  if (!unique.length) return map;
  const listed = await db.from("profiles").select("id, full_name").in("id", unique);
  for (const row of (listed.data || []) as { id: string; full_name: string | null }[]) {
    map.set(row.id, row.full_name || "");
  }
  return map;
}

async function progressOf(db: Db, projectIds: string[]) {
  const result = new Map<string, number | null>();
  for (const id of projectIds) result.set(id, null);
  if (!projectIds.length) return result;
  const [boq, measures] = await Promise.all([
    db.from("boq_items").select("id, project_id, planned_qty, rate").in("project_id", projectIds),
    db.from("measurements").select("boq_item_id, quantity, entry_kind, approval_status").in("project_id", projectIds),
  ]);
  if (boq.error || measures.error) return result;
  const done = new Map<string, number>();
  for (const row of (measures.data || []) as { boq_item_id: string | null; quantity: number; entry_kind: string; approval_status: string }[]) {
    if (!row.boq_item_id || !countsTowardProgress(row.entry_kind, row.approval_status)) continue;
    done.set(row.boq_item_id, (done.get(row.boq_item_id) || 0) + (Number(row.quantity) || 0));
  }
  const lines = new Map<string, { planned: number; rate: number; done: number }[]>();
  for (const row of (boq.data || []) as { id: string; project_id: string; planned_qty: number; rate: number }[]) {
    const list = lines.get(row.project_id) || [];
    list.push({ planned: Number(row.planned_qty) || 0, rate: Number(row.rate) || 0, done: done.get(row.id) || 0 });
    lines.set(row.project_id, list);
  }
  for (const id of projectIds) result.set(id, progressPercent(lines.get(id) || []));
  return result;
}

function projectJson(row: ProjectRaw, manager: string, progress: number | null): IntegrationProject {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    client: row.customer || "",
    location: row.site_address || "",
    status: row.status,
    progress_percent: progress,
    manager,
    start_date: row.expected_start_date,
    end_date: row.expected_end_date,
    updated_at: hoChiMinhStamp(row.created_at),
  };
}

export async function listProjects(db: Db, input: { status: string; search: string; from: number; to: number }) {
  let query = db.from("projects").select(PROJECT_COLUMNS, { count: "exact" }).order("code");
  if (input.status) query = query.eq("status", input.status);
  const search = input.search.replace(/[%_,]/g, "").trim();
  if (search) query = query.or(`code.ilike.%${search}%,name.ilike.%${search}%,customer.ilike.%${search}%`);
  const listed = await query.range(input.from, input.to);
  if (listed.error) throw new Error(listed.error.message);
  const rows = (listed.data || []) as ProjectRaw[];
  const [managers, progress] = await Promise.all([
    namesOf(db, rows.map((row) => row.lead_id || "")),
    progressOf(db, rows.map((row) => row.id)),
  ]);
  return {
    total: listed.count || 0,
    data: rows.map((row) => projectJson(row, managers.get(row.lead_id || "") || "", progress.get(row.id) ?? null)),
  };
}

export async function oneProject(db: Db, ref: string) {
  const row = await projectByRef(db, ref);
  if (!row) return null;
  const [managers, progress] = await Promise.all([
    namesOf(db, [row.lead_id || ""]),
    progressOf(db, [row.id]),
  ]);
  return projectJson(row, managers.get(row.lead_id || "") || "", progress.get(row.id) ?? null);
}

async function projectByRef(db: Db, ref: string) {
  if (/^[0-9a-f-]{36}$/i.test(ref)) {
    const byId = await db.from("projects").select(PROJECT_COLUMNS).eq("id", ref).maybeSingle();
    if (byId.error) throw new Error(byId.error.message);
    if (byId.data) return byId.data as ProjectRaw;
  }
  const byCode = await db.from("projects").select(PROJECT_COLUMNS).eq("code", ref).maybeSingle();
  if (byCode.error) throw new Error(byCode.error.message);
  return (byCode.data || null) as ProjectRaw | null;
}

type DiaryRaw = {
  id: string;
  project_id: string;
  created_by: string | null;
  diary_date: string;
  work_note: string | null;
  incident_note: string | null;
  instruction_note: string | null;
  remedy_note: string | null;
  weather: string | null;
  site_condition: string | null;
  safety_status: string | null;
  quantity: number | null;
  task_id: string | null;
  labour_count: number | null;
  image_urls: string[] | null;
  created_at: string;
  updated_at: string;
};

const DIARY_COLUMNS = "id, project_id, created_by, diary_date, work_note, incident_note, instruction_note, remedy_note, weather, site_condition, safety_status, quantity, task_id, labour_count, image_urls, created_at, updated_at";

function reportJson(row: DiaryRaw, projectName: string, author: string): IntegrationReport {
  const photos = (row.image_urls || []).filter(Boolean).map((url) => ({
    url: integrationFileHref(url) || url,
    caption: "",
    taken_at: String(row.diary_date).slice(0, 10),
  }));
  return {
    id: row.id,
    project_id: row.project_id,
    project_name: projectName,
    report_date: String(row.diary_date).slice(0, 10),
    author,
    work_done: row.work_note || "",
    issues: row.incident_note || "",
    next_plan: row.instruction_note || "",
    remedy: row.remedy_note || "",
    weather: row.weather || "",
    site_condition: row.site_condition || "",
    safety_status: row.safety_status || "",
    quantity: row.quantity === null || row.quantity === undefined ? null : Number(row.quantity),
    task_id: row.task_id,
    manpower: row.labour_count === null || row.labour_count === undefined ? null : Number(row.labour_count),
    status: "recorded",
    created_at: hoChiMinhStamp(row.created_at),
    updated_at: hoChiMinhStamp(row.updated_at),
    photos,
  };
}

export async function listReports(db: Db, input: { projectId: string; from: string; to: string; rangeFrom: number; rangeTo: number }) {
  let projectIds: string[] | null = null;
  if (input.projectId) {
    const project = await projectByRef(db, input.projectId);
    if (!project) return { total: 0, missing: true, data: [] as IntegrationReport[] };
    projectIds = [project.id];
  }
  let query = db.from("diaries").select(DIARY_COLUMNS, { count: "exact" }).order("diary_date", { ascending: false });
  if (projectIds) query = query.in("project_id", projectIds);
  if (input.from) query = query.gte("diary_date", input.from);
  if (input.to) query = query.lte("diary_date", input.to);
  const listed = await query.range(input.rangeFrom, input.rangeTo);
  if (listed.error) throw new Error(listed.error.message);
  const rows = (listed.data || []) as DiaryRaw[];
  const projects = rows.length
    ? await db.from("projects").select("id, name").in("id", [...new Set(rows.map((row) => row.project_id))])
    : { data: [], error: null };
  if (projects.error) throw new Error(projects.error.message);
  const projectName = new Map(((projects.data || []) as { id: string; name: string }[]).map((row) => [row.id, row.name]));
  const authors = await namesOf(db, rows.map((row) => row.created_by || ""));
  return {
    total: listed.count || 0,
    missing: false,
    data: rows.map((row) => reportJson(row, projectName.get(row.project_id) || "", authors.get(row.created_by || "") || "")),
  };
}

export async function oneReport(db: Db, id: string) {
  const listed = await db.from("diaries").select(DIARY_COLUMNS).eq("id", id).maybeSingle();
  if (listed.error) throw new Error(listed.error.message);
  const row = listed.data as DiaryRaw | null;
  if (!row) return null;
  const [project, authors] = await Promise.all([
    db.from("projects").select("name").eq("id", row.project_id).maybeSingle(),
    namesOf(db, [row.created_by || ""]),
  ]);
  return reportJson(row, (project.data as { name?: string } | null)?.name || "", authors.get(row.created_by || "") || "");
}

export async function listDocuments(db: Db, ref: string, input: { category: string; from: number; to: number }) {
  const project = await projectByRef(db, ref);
  if (!project) return null;
  let query = db.from("documents").select("id, project_id, created_by, kind, title, file_url, created_at", { count: "exact" }).eq("project_id", project.id).order("created_at", { ascending: false });
  if (input.category) query = query.eq("kind", input.category);
  const listed = await query.range(input.from, input.to);
  if (listed.error) throw new Error(listed.error.message);
  const rows = (listed.data || []) as { id: string; project_id: string | null; created_by: string | null; kind: string; title: string; file_url: string; created_at: string }[];
  const authors = await namesOf(db, rows.map((row) => row.created_by || ""));
  const data: IntegrationDocument[] = rows.map((row) => ({
    id: row.id,
    project_id: row.project_id || project.id,
    name: row.title,
    category: row.kind,
    file_type: fileTypeOf(row.file_url || row.title),
    file_size: null,
    uploaded_by: authors.get(row.created_by || "") || "",
    uploaded_at: hoChiMinhStamp(row.created_at),
    download_url: integrationFileHref(row.file_url) || row.file_url,
  }));
  return { total: listed.count || 0, data };
}

export async function exportSource(db: Db, ref: string, from: string, to: string) {
  const project = await projectByRef(db, ref);
  if (!project) return null;
  const [listed, attendance, tasks, boq, measures] = await Promise.all([
    db.from("diaries").select("task_id, diary_date, work_note, quantity, weather, site_condition, safety_status, incident_note, instruction_note, image_urls").eq("project_id", project.id).gte("diary_date", from).lte("diary_date", to).order("diary_date"),
    db.from("attendance").select("work_date, status, crew_id, worker_id").eq("project_id", project.id).gte("work_date", from).lte("work_date", to),
    db.from("tasks").select("id, code, subject, parent_id, is_group, recovery_note").eq("project_id", project.id),
    db.from("boq_items").select("id, task_id, planned_qty").eq("project_id", project.id),
    db.from("measurements").select("boq_item_id, measurement_date, quantity, entry_kind, approval_status").eq("project_id", project.id).lte("measurement_date", to),
  ]);
  for (const result of [listed, attendance, tasks, boq, measures]) {
    if (result.error) throw new Error(result.error.message);
  }
  const crewIds = [...new Set(((attendance.data || []) as { crew_id?: string | null }[]).map((row) => row.crew_id).filter(Boolean))] as string[];
  const crewList = crewIds.length ? await db.from("crews").select("id, name").in("id", crewIds) : { data: [], error: null };
  if (crewList.error) throw new Error(crewList.error.message);
  const source: WeeklySource = {
    projectName: project.name,
    customer: project.customer || "",
    requirement: project.requirement || "",
    company: project.company || "",
    summaryNote: project.summary_note || "",
    from,
    to,
    tasks: ((tasks.data || []) as { id: string; code: string | null; subject: string | null; parent_id: string | null; is_group: boolean | null; recovery_note: string | null }[]).map((task) => ({
      id: task.id,
      code: task.code || "",
      subject: task.subject || "",
      parentId: task.parent_id,
      isGroup: Boolean(task.is_group),
      recoveryNote: task.recovery_note,
    })),
    diaries: ((listed.data || []) as { diary_date: string; task_id: string | null; work_note: string | null; quantity: number | null; weather: string | null; site_condition: string | null; safety_status: string | null; incident_note: string | null; instruction_note: string | null; image_urls: string[] | null }[]).map((row) => ({
      date: String(row.diary_date),
      taskId: row.task_id,
      workNote: row.work_note,
      quantity: row.quantity,
      weather: row.weather,
      siteCondition: row.site_condition,
      safetyStatus: row.safety_status,
      incidentNote: row.incident_note,
      instructionNote: row.instruction_note,
      images: row.image_urls || [],
    })),
    attendance: ((attendance.data || []) as { work_date: string; status: string | null; crew_id: string | null; worker_id: string }[]).map((row) => ({
      date: String(row.work_date),
      crewId: row.crew_id,
      workerId: row.worker_id,
      status: row.status,
    })),
    crews: ((crewList.data || []) as { id: string; name: string }[]).map((row) => ({ id: row.id, name: row.name })),
    boq: ((boq.data || []) as { id: string; task_id: string | null; planned_qty: number }[]).map((row) => ({
      id: row.id,
      taskId: row.task_id,
      plannedQty: Number(row.planned_qty) || 0,
    })),
    measurements: ((measures.data || []) as { boq_item_id: string; measurement_date: string; quantity: number; entry_kind: string; approval_status: string }[]).map((row) => ({
      boqItemId: row.boq_item_id,
      date: String(row.measurement_date),
      quantity: Number(row.quantity) || 0,
      entryKind: row.entry_kind,
      approval: row.approval_status,
    })),
  };
  return { project, book: buildWeeklyBook(source) };
}

async function diaryActor(db: Db) {
  const configured = process.env.INTEGRATION_ACTOR_ID?.trim() || "";
  if (configured) return configured;
  const admin = await db.from("profiles").select("id").eq("app_role", "admin").limit(1).maybeSingle();
  if (admin.error) throw new Error(admin.error.message);
  const id = (admin.data as { id?: string } | null)?.id || "";
  if (!id) throw new Error("Chưa có tài khoản admin để ghi nhật ký tích hợp.");
  return id;
}

async function diaryOpen(db: Db) {
  const settings = await db.from("app_settings").select("enable_site_diary").eq("id", 1).maybeSingle();
  if (settings.error) throw new Error(settings.error.message);
  const enabled = (settings.data as { enable_site_diary?: number } | null)?.enable_site_diary;
  return enabled !== 0;
}

function diaryFields(input: DiaryWrite | (DiaryPatch & { workDone?: string })) {
  const fields: Partial<DiaryRecord> = {};
  if ("workDone" in input && input.workDone !== undefined) fields.work_note = input.workDone;
  if ("issues" in input && input.issues !== undefined) fields.incident_note = input.issues || null;
  if ("nextPlan" in input && input.nextPlan !== undefined) fields.instruction_note = input.nextPlan || null;
  if ("remedy" in input && input.remedy !== undefined) fields.remedy_note = input.remedy || null;
  if ("weather" in input && input.weather !== undefined) fields.weather = input.weather || null;
  if ("siteCondition" in input && input.siteCondition !== undefined) fields.site_condition = input.siteCondition || null;
  if ("safetyStatus" in input && input.safetyStatus !== undefined) fields.safety_status = input.safetyStatus || null;
  if ("manpower" in input && input.manpower !== undefined) fields.labour_count = input.manpower;
  if ("quantity" in input && input.quantity !== undefined) fields.quantity = input.quantity;
  if ("taskId" in input && input.taskId !== undefined) fields.task_id = input.taskId || null;
  if ("imageUrls" in input && input.imageUrls !== undefined) fields.image_urls = input.imageUrls.map(storedDiaryUrl).filter(Boolean);
  if ("reportDate" in input && input.reportDate !== undefined) fields.diary_date = input.reportDate;
  return fields;
}

export async function saveDiary(db: Db, input: DiaryWrite) {
  if (!(await diaryOpen(db))) return { error: "Nhật ký đang tắt.", status: 400 as const, report: null };
  const project = await projectByRef(db, input.projectId);
  if (!project) return { error: "Không tìm thấy dự án.", status: 404 as const, report: null };
  if (input.taskId) {
    const task = await db.from("tasks").select("id").eq("id", input.taskId).eq("project_id", project.id).maybeSingle();
    if (task.error) throw new Error(task.error.message);
    if (!task.data) return { error: "Hạng mục không thuộc công trình này.", status: 400 as const, report: null };
  }
  if (input.clientRequestId) {
    const existing = await db.from("diaries").select("id").eq("client_request_id", input.clientRequestId).maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    if (existing.data) {
      const report = await oneReport(db, (existing.data as { id: string }).id);
      return { error: "", status: 200 as const, report };
    }
  }
  const actor = await diaryActor(db);
  let lookup = db.from("diaries").select("id").eq("project_id", project.id).eq("diary_date", input.reportDate).eq("created_by", actor);
  lookup = input.taskId ? lookup.eq("task_id", input.taskId) : lookup.is("task_id", null);
  const prior = await lookup.maybeSingle();
  if (prior.error) throw new Error(prior.error.message);
  const fields: Partial<DiaryRecord> = {
    ...diaryFields(input),
    project_id: project.id,
    created_by: actor,
    diary_date: input.reportDate,
    client_request_id: input.clientRequestId || null,
  };
  if (prior.data) {
    const updated = await db.from("diaries").update(fields).eq("id", (prior.data as { id: string }).id).select("id").single();
    if (updated.error) throw new Error(updated.error.message);
    return { error: "", status: 200 as const, report: await oneReport(db, (updated.data as { id: string }).id) };
  }
  const inserted = await db.from("diaries").insert(fields).select("id").single();
  if (inserted.error) throw new Error(inserted.error.message);
  return { error: "", status: 201 as const, report: await oneReport(db, (inserted.data as { id: string }).id) };
}

export async function patchDiary(db: Db, id: string, input: DiaryPatch) {
  if (!(await diaryOpen(db))) return { error: "Nhật ký đang tắt.", status: 400 as const, report: null };
  const current = await db.from("diaries").select("id, project_id").eq("id", id).maybeSingle();
  if (current.error) throw new Error(current.error.message);
  if (!current.data) return { error: "Không tìm thấy báo cáo.", status: 404 as const, report: null };
  if (input.taskId) {
    const task = await db.from("tasks").select("id").eq("id", input.taskId).eq("project_id", (current.data as { project_id: string }).project_id).maybeSingle();
    if (task.error) throw new Error(task.error.message);
    if (!task.data) return { error: "Hạng mục không thuộc công trình này.", status: 400 as const, report: null };
  }
  const updated = await db.from("diaries").update(diaryFields(input)).eq("id", id).select("id").single();
  if (updated.error) throw new Error(updated.error.message);
  return { error: "", status: 200 as const, report: await oneReport(db, id) };
}

export async function listAttendance(db: Db, ref: string, input: { from: string; to: string; rangeFrom: number; rangeTo: number }) {
  const project = await projectByRef(db, ref);
  if (!project) return null;
  let query = db.from("attendance").select("id, worker_id, work_date, status, start_time, end_time, note", { count: "exact" }).eq("project_id", project.id).order("work_date", { ascending: false });
  if (input.from) query = query.gte("work_date", input.from);
  if (input.to) query = query.lte("work_date", input.to);
  const listed = await query.range(input.rangeFrom, input.rangeTo);
  if (listed.error) throw new Error(listed.error.message);
  const rows = (listed.data || []) as { id: string; worker_id: string; work_date: string; status: string | null; start_time: string | null; end_time: string | null; note: string | null }[];
  const workerIds = [...new Set(rows.map((row) => row.worker_id))];
  const workers = workerIds.length ? await db.from("workers").select("id, full_name").in("id", workerIds) : { data: [], error: null };
  if (workers.error) throw new Error(workers.error.message);
  const names = new Map(((workers.data || []) as { id: string; full_name: string }[]).map((row) => [row.id, row.full_name]));
  return {
    total: listed.count || 0,
    data: rows.map((row) => ({
      id: row.id,
      worker_id: row.worker_id,
      worker_name: names.get(row.worker_id) || "",
      work_date: String(row.work_date).slice(0, 10),
      status: row.status || "",
      start_time: row.start_time ? String(row.start_time).slice(0, 5) : "",
      end_time: row.end_time ? String(row.end_time).slice(0, 5) : "",
      note: row.note || "",
    })),
  };
}

export async function listTasks(db: Db, ref: string) {
  const project = await projectByRef(db, ref);
  if (!project) return null;
  const listed = await db.from("tasks").select("id, code, subject, parent_id, is_group, status, planned_end, actual_end").eq("project_id", project.id).order("code");
  if (listed.error) throw new Error(listed.error.message);
  return {
    project_id: project.id,
    data: ((listed.data || []) as { id: string; code: string | null; subject: string | null; parent_id: string | null; is_group: boolean | null; status: string | null; planned_end: string | null; actual_end: string | null }[]).map((row) => ({
      id: row.id,
      code: row.code || "",
      name: row.subject || "",
      parent_id: row.parent_id,
      is_group: Boolean(row.is_group),
      status: row.status || "",
      planned_end: row.planned_end,
      actual_end: row.actual_end,
    })),
  };
}

export async function downloadIntegrationFile(db: Db, key: string) {
  const downloaded = await db.storage.from("site-photos").download(key);
  if (downloaded.error || !downloaded.data) return null;
  return {
    bytes: new Uint8Array(await downloaded.data.arrayBuffer()),
    type: downloaded.data.type || "application/octet-stream",
  };
}

export async function storeIntegrationFile(db: Db, fileName: string, bytes: Uint8Array, contentType: string) {
  const slim = await shrinkImage(bytes, fileName, contentType || "application/octet-stream");
  const safe = slim.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "tep";
  const actor = await diaryActor(db);
  const key = `${actor}/tien-do/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safe}`;
  const uploaded = await db.storage.from("site-photos").upload(key, slim.bytes, {
    contentType: slim.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploaded.error) throw new Error(uploaded.error.message);
  return { key, url: `/api/integration/files?key=${encodeURIComponent(key)}`, stored_url: `/api/files?key=${encodeURIComponent(key)}` };
}
