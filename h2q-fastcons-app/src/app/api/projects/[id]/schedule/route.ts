import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { assignedIds, requireAnyDuty } from "@/lib/data/people";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import { assertScheduleSave, isCalendarDay, scheduleMark, todayInHoChiMinh } from "@/lib/construction/rules";
import { ganttArrow, ganttCalendar, inclusiveDays, orderGanttTasks } from "@/lib/construction/schedule-gantt";
import type { ProjectRecord, TaskRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function dayOrNull(value: unknown): string | null | "invalid" {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return isCalendarDay(text) ? text : "invalid";
}

async function projectByRef(supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>, ref: string) {
  const byCode = await supabase.from("projects").select("id, code, name, status, gate").eq("code", ref).maybeSingle();
  if (byCode.error) return { error: byCode.error.message, project: null };
  if (byCode.data) return { error: null, project: byCode.data as Pick<ProjectRecord, "id" | "code" | "name" | "status"> & { gate?: string | null } };
  const byId = await supabase.from("projects").select("id, code, name, status, gate").eq("id", ref).maybeSingle();
  if (byId.error) return { error: byId.error.message, project: null };
  return { error: null, project: (byId.data as (Pick<ProjectRecord, "id" | "code" | "name" | "status"> & { gate?: string | null }) | null) };
}

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const ref = decodeURIComponent((await params).id);
  const [found, scope] = await Promise.all([
    projectByRef(gate.supabase, ref),
    assignedIds(gate.supabase, gate.user.id),
  ]);
  if (found.error) return jsonError(found.error, 400);
  if (!found.project) return jsonError("Không tìm thấy công trình.", 404);
  if (scope && !scope.has(found.project.id)) return jsonError("Không tìm thấy công trình.", 404);
  const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, found.project.id, found.project);
  if (hidden) return hidden;

  const tasks = await gate.supabase
    .from("tasks")
    .select("id, code, subject, parent_id, is_group, planned_start, planned_end, actual_start, actual_end, delay_reason, recovery_note")
    .eq("project_id", found.project.id)
    .order("code");
  if (tasks.error) return jsonError(tasks.error.message, 400);

  const today = todayInHoChiMinh();
  const mapped = ((tasks.data || []) as Pick<
    TaskRecord,
    "id" | "code" | "subject" | "parent_id" | "is_group" | "planned_start" | "planned_end" | "actual_start" | "actual_end" | "delay_reason" | "recovery_note"
  >[]).map((task) => ({
    id: task.id,
    code: task.code,
    subject: task.subject,
    parentId: task.parent_id,
    isGroup: Boolean(task.is_group),
    plannedStart: task.planned_start,
    plannedEnd: task.planned_end,
    actualStart: task.actual_start,
    actualEnd: task.actual_end,
    delayReason: task.delay_reason,
    recoveryNote: task.recovery_note,
  }));
  const rows = orderGanttTasks(mapped).map((task) => {
    const mark = scheduleMark({ plannedEnd: task.plannedEnd, actualEnd: task.actualEnd }, today);
    const arrow = ganttArrow(task, today);
    return {
      ...task,
      days: inclusiveDays(task.plannedStart, task.plannedEnd),
      mark: mark.mark,
      lateDays: mark.lateDays,
      arrowStart: arrow.start,
      arrowEnd: arrow.end,
      arrowColor: arrow.color,
      incomplete: arrow.incomplete,
    };
  });
  const calendar = ganttCalendar(mapped, today);
  return NextResponse.json({ project: found.project, days: calendar.overflow.length ? [] : calendar.days, overflow: calendar.overflow, tasks: rows });
}

export async function PATCH(request: Request, { params }: Params) {
  const gate = await requireAnyDuty(["thi_cong", "quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const ref = decodeURIComponent((await params).id);
  const found = await projectByRef(gate.supabase, ref);
  if (found.error) return jsonError(found.error, 400);
  if (!found.project) return jsonError("Không tìm thấy công trình.", 404);
  const scope = await assignedIds(gate.supabase, gate.user.id);
  if (scope && !scope.has(found.project.id)) return jsonError("Bạn không được cập nhật tiến độ công trình này.", 403);
  const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, found.project.id);
  if (hidden) return hidden;
  const fieldOnly = gate.access.role !== "superadmin" && !gate.access.duties.includes("quan_ly");

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const jobs = Array.isArray(body?.tasks) ? body.tasks as Record<string, unknown>[] : body ? [body] : [];
  if (!jobs.length) return jsonError("Thiếu hạng mục.", 400);
  const today = todayInHoChiMinh();
  const projectId = found.project.id;
  const writes = [];
  for (const item of jobs) {
    const taskId = String(item.taskId || "").trim();
    if (!taskId) return jsonError("Thiếu hạng mục.", 400);
    const dates = {
      planned_start: dayOrNull(item.plannedStart),
      planned_end: dayOrNull(item.plannedEnd),
      actual_start: dayOrNull(item.actualStart),
      actual_end: dayOrNull(item.actualEnd),
    };
    if (Object.values(dates).includes("invalid")) return jsonError("Ngày không hợp lệ.", 400);
    const delayReason = String(item.delayReason || "");
    const recoveryNote = String(item.recoveryNote || "");
    try {
      assertScheduleSave(
        {
          plannedStart: dates.planned_start as string | null,
          plannedEnd: dates.planned_end as string | null,
          actualStart: dates.actual_start as string | null,
          actualEnd: dates.actual_end as string | null,
          delayReason,
        },
        today,
      );
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Tiến độ không hợp lệ.", 400);
    }
    writes.push(gate.supabase
      .from("tasks")
      .update(fieldOnly ? {
        actual_start: dates.actual_start as string | null,
        actual_end: dates.actual_end as string | null,
        delay_reason: delayReason.trim() || null,
        recovery_note: recoveryNote.trim() || null,
      } : {
        planned_start: dates.planned_start as string | null,
        planned_end: dates.planned_end as string | null,
        actual_start: dates.actual_start as string | null,
        actual_end: dates.actual_end as string | null,
        delay_reason: delayReason.trim() || null,
        recovery_note: recoveryNote.trim() || null,
      })
      .eq("id", taskId)
      .eq("project_id", projectId)
      .select("id")
      .maybeSingle());
  }

  const updated = await Promise.all(writes);
  const failed = updated.find((row) => row.error || !row.data);
  if (failed?.error) return jsonError(failed.error.message, 400);
  if (failed) return jsonError("Hạng mục không thuộc công trình này.", 404);
  return NextResponse.json({ ok: true, count: writes.length });
}
