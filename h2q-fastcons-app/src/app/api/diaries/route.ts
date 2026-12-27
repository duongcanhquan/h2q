import { NextResponse } from "next/server";
import { assignedIds, requireAnyDuty } from "@/lib/data/people";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import {
  geofenceRing,
  jsonError,
  loadSettings,
  num,
  requireUser,
} from "@/lib/data/field";
import { evaluateGeofence } from "@/lib/geo/geofence";
import { dayLabour } from "@/lib/construction/chart-series";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { presentWorkerIds } from "@/lib/construction/papers";
import type { DiaryRecord, ProjectRecord } from "@/lib/supabase/database.types";
import type { SiteDiaryPayload } from "@/lib/domain/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const code = url.searchParams.get("project") || "";
  const date = (url.searchParams.get("date") || "").slice(0, 10);
  const from = (url.searchParams.get("from") || "").slice(0, 10);
  const to = (url.searchParams.get("to") || "").slice(0, 10);
  const all = url.searchParams.get("all") === "1";
  const range = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to);
  if (!code || (!all && !range && !/^\d{4}-\d{2}-\d{2}$/.test(date))) return jsonError("Chọn công trình và ngày.", 400);
  if (!all && range && (to < from || Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 62 * 86400000)) {
    return jsonError("Khoảng báo cáo tối đa 62 ngày, và ngày kết thúc không trước ngày bắt đầu.", 400);
  }
  const projectRes = await gate.supabase.from("projects").select("id").eq("code", code).maybeSingle();
  if (projectRes.error) return jsonError(projectRes.error.message, 400);
  const project = projectRes.data as { id: string } | null;
  if (!project) return jsonError("Không tìm thấy công trình.", 404);
  const scope = await assignedIds(gate.supabase, gate.user.id);
  if (scope && !scope.has(project.id)) return jsonError("Bạn không được xem nhật ký công trình này.", 403);
  const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, project.id);
  if (hidden) return hidden;
  let query = gate.supabase
    .from("diaries")
    .select("id, task_id, diary_date, work_note, quantity, labour_count, weather, site_condition, safety_status, incident_note, instruction_note, remedy_note, image_urls")
    .eq("project_id", project.id)
    .order("diary_date", { ascending: false });
  query = all ? query.limit(1500) : range ? query.gte("diary_date", from).lte("diary_date", to) : query.eq("diary_date", date);
  const rows = await query;
  if (rows.error) return jsonError(rows.error.message, 400);
  const list = rows.data || [];
  if (!range && !all) return NextResponse.json({ rows: list });
  const taskIds = [...new Set(list.map((row) => (row as { task_id?: string | null }).task_id).filter(Boolean))] as string[];
  const tasks = taskIds.length
    ? await gate.supabase.from("tasks").select("id, subject").in("id", taskIds)
    : { data: [], error: null };
  if (tasks.error) return jsonError(tasks.error.message, 400);
  const names = new Map(((tasks.data || []) as { id: string; subject: string }[]).map((task) => [task.id, task.subject]));
  const days = new Map<string, {
    date: string;
    weather: string;
    site: string;
    safety: string;
    lines: { task: string; note: string; quantity: number | null }[];
    labour: number;
    issues: string[];
    instructions: string[];
    remedies: string[];
    photos: string[];
  }>();
  for (const row of list as {
    diary_date: string;
    task_id: string | null;
    work_note: string | null;
    quantity: number | null;
    labour_count: number | null;
    weather: string | null;
    site_condition: string | null;
    safety_status: string | null;
    incident_note: string | null;
    instruction_note: string | null;
    remedy_note: string | null;
    image_urls: string[] | null;
  }[]) {
    const key = String(row.diary_date).slice(0, 10);
    const day = days.get(key) || { date: key, weather: "", site: "", safety: "", lines: [], labour: 0, issues: [], instructions: [], remedies: [], photos: [] };
    day.labour = Math.max(day.labour, Number(row.labour_count) || 0);
    if (!day.weather && row.weather) day.weather = row.weather;
    if (!day.site && row.site_condition) day.site = row.site_condition;
    if (!day.safety && row.safety_status) day.safety = row.safety_status;
    if (row.work_note) day.lines.push({ task: row.task_id ? names.get(row.task_id) || "Việc trong ngày" : "Chung", note: row.work_note, quantity: row.quantity });
    if (row.incident_note) day.issues.push(row.incident_note);
    if (row.instruction_note) day.instructions.push(row.instruction_note);
    if (row.remedy_note) day.remedies.push(row.remedy_note);
    if (!all) day.photos.push(...(row.image_urls || []));
    days.set(key, day);
  }
  const dates = [...days.keys()];
  if (dates.length) {
    const stamps = await gate.supabase.from("attendance").select("work_date, worker_id, status").eq("project_id", project.id).in("work_date", dates);
    if (!stamps.error) {
      const presentByDate = new Map<string, { workerId: string; status: string }[]>();
      for (const row of (stamps.data || []) as { work_date: string; worker_id: string; status: string }[]) {
        const key = String(row.work_date).slice(0, 10);
        const list = presentByDate.get(key) || [];
        list.push({ workerId: row.worker_id, status: row.status });
        presentByDate.set(key, list);
      }
      for (const day of days.values()) {
        day.labour = dayLabour(day.labour, presentWorkerIds(presentByDate.get(day.date) || []).length);
      }
    }
  }
  const report = [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
  const daysOut = all
    ? report.map((day) => ({ date: day.date, weather: day.weather, site: day.site, safety: day.safety, lines: day.lines, labour: day.labour, issues: day.issues, instructions: day.instructions, remedies: day.remedies }))
    : report;
  return NextResponse.json({
    from,
    to,
    days: daysOut,
    summary: {
      days: report.length,
      issues: report.filter((day) => day.issues.length).length,
      photos: report.reduce((sum, day) => sum + day.photos.length, 0),
    },
  });
}

export async function POST(request: Request) {
  const gate = await requireAnyDuty(["thi_cong", "quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase, user } = gate;

  let body: SiteDiaryPayload;
  try {
    body = (await request.json()) as SiteDiaryPayload;
  } catch {
    return jsonError("Dữ liệu nhật ký không đọc được.", 400);
  }
  if (!body.project) return jsonError("Thiếu công trình.", 400);
  const date = body.date || todayInHoChiMinh();
  const settings = await loadSettings(supabase);
  if (!settings.enable_site_diary) return jsonError("Nhật ký đang tắt.", 400);
  if (settings.gps_required && (num(body.gps_lat) == null || num(body.gps_lng) == null)) {
    return jsonError("GPS bắt buộc.", 400);
  }

  const clientRequestId = body.client_request_id?.trim() || null;
  if (clientRequestId) {
    const existing = await supabase
      .from("diaries")
      .select("id")
      .eq("client_request_id", clientRequestId)
      .maybeSingle();
    if (existing.data) {
      const row = existing.data as Pick<DiaryRecord, "id">;
      return NextResponse.json({
        project: body.project,
        date,
        entries: [row.id],
        count: 1,
      });
    }
  }

  const projectRes = await supabase.from("projects").select("id, code, name, geofence").eq("code", body.project).maybeSingle();
  if (projectRes.error) return jsonError(projectRes.error.message, 400);
  if (!projectRes.data) return jsonError("Không tìm thấy công trình.", 404);
  const project = projectRes.data as ProjectRecord;
  const scope = await assignedIds(supabase, user.id);
  if (scope && !scope.has(project.id)) return jsonError("Bạn không được ghi nhật ký công trình này.", 403);
  const hidden = await denyHiddenSiteWork(supabase, user.id, project.id);
  if (hidden) return hidden;

  const fence = evaluateGeofence(
    settings.geofence_enforcement,
    num(body.gps_lat),
    num(body.gps_lng),
    geofenceRing(project.geofence),
  );
  if (fence.action === "block") return jsonError(`${fence.message} Không gửi được.`, 400);

  const lines = body.lines?.length ? body.lines : [{}];
  const taskIds = [...new Set(lines.map((entry) => entry.task).filter(Boolean))] as string[];
  if (taskIds.length) {
    const foundTasks = await supabase.from("tasks").select("id").in("id", taskIds).eq("project_id", project.id);
    if (foundTasks.error) return jsonError(foundTasks.error.message, 400);
    if ((foundTasks.data || []).length !== taskIds.length) return jsonError("Hạng mục không thuộc công trình này.", 400);
  }
  const savedLines = await Promise.all(lines.map(async (entry) => {
    const taskId: string | null = entry.task || null;
    const imageUrls = [...(taskId ? entry.image_urls || [] : body.image_urls || [])].map((url) => url.trim()).filter(Boolean);
    return upsertDiary(supabase, {
      projectId: project.id,
      userId: user.id,
      date,
      clientRequestId: taskId ? null : clientRequestId,
      taskId,
      imageUrls,
      fields: {
        weather: body.weather || null,
        site_condition: body.site_condition || null,
        safety_status: body.safety_status || null,
        work_note: (taskId ? entry.description : body.work_note || entry.description) || null,
        task_id: taskId,
        quantity: num(entry.quantity),
        labour_count: Number.isFinite(Number(entry.labour_count)) ? Math.round(Number(entry.labour_count)) : null,
        equipment_note: entry.equipment_note || null,
        incident_note: taskId ? null : body.incident_note?.trim() || null,
        instruction_note: taskId ? null : body.instruction_note?.trim() || null,
        remedy_note: taskId ? null : body.remedy_note?.trim() || null,
        gps_lat: num(body.gps_lat),
        gps_lng: num(body.gps_lng),
        gps_accuracy: num(body.gps_accuracy),
        geofence_outside: fence.outside === 1,
      },
    });
  }));
  const failed = savedLines.find((row) => row.error);
  if (failed) return jsonError(failed.error, 400);
  const ids = savedLines.map((row) => row.id).filter(Boolean);
  return NextResponse.json({
    project: project.code,
    date,
    entries: ids,
    count: ids.length,
    geofence_outside: fence.outside,
    geofence_reason: fence.reason,
  });
}

async function upsertDiary(
  supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>,
  input: {
    projectId: string;
    userId: string;
    date: string;
    clientRequestId: string | null;
    taskId: string | null;
    imageUrls: string[];
    fields: Record<string, unknown>;
  },
) {
  let lookup = supabase.from("diaries").select("id, image_urls").eq("project_id", input.projectId).eq("diary_date", input.date).eq("created_by", input.userId);
  lookup = input.taskId ? lookup.eq("task_id", input.taskId) : lookup.is("task_id", null);
  const prior = await lookup.maybeSingle();
  if (prior.error) return { error: prior.error.message, id: "" };
  const fields = {
    ...input.fields,
    image_urls: input.imageUrls,
  };
  if (prior.data) {
    const existing = prior.data as Pick<DiaryRecord, "id" | "image_urls">;
    const updated = await supabase.from("diaries").update(fields).eq("id", existing.id).select("id").single();
    if (updated.error) return { error: updated.error.message, id: "" };
    await linkDiaryPhotos(supabase, input.projectId, input.taskId, input.date, input.userId, input.imageUrls);
    return { error: "", id: existing.id };
  }
  const inserted = await supabase.from("diaries").insert({
    project_id: input.projectId,
    created_by: input.userId,
    diary_date: input.date,
    client_request_id: input.clientRequestId,
    ...fields,
  }).select("id").single();
  if (inserted.error) return { error: inserted.error.message, id: "" };
  const id = (inserted.data as Pick<DiaryRecord, "id">).id;
  await linkDiaryPhotos(supabase, input.projectId, input.taskId, input.date, input.userId, input.imageUrls);
  return { error: "", id };
}

async function linkDiaryPhotos(
  supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>,
  projectId: string,
  taskId: string | null,
  date: string,
  userId: string,
  urls: string[],
) {
  if (!urls.length) return;
  const existing = await supabase.from("documents").select("file_url").eq("project_id", projectId).in("file_url", urls);
  if (existing.error) return;
  const have = new Set(((existing.data || []) as { file_url: string }[]).map((row) => row.file_url));
  const rows = urls.filter((url) => !have.has(url)).map((url) => ({
    project_id: projectId,
    task_id: taskId,
    kind: "tien_do" as const,
    title: `Nhật ký ${date}`,
    file_url: url,
    storage_key: url,
    taken_on: date,
    note: "Ảnh nhật ký thi công",
    created_by: userId,
  }));
  if (!rows.length) return;
  const inserted = await supabase.from("documents").insert(rows);
  if (inserted.error && /created_by|schema cache/i.test(inserted.error.message)) {
    await supabase.from("documents").insert(rows.map(({ created_by: _by, ...rest }) => rest));
  }
}
