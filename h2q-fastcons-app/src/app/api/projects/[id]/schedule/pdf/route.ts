import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { assignedIds, requireAnyDuty } from "@/lib/data/people";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import { scheduleMark, todayInHoChiMinh } from "@/lib/construction/rules";
import { ganttArrow, ganttCalendar, inclusiveDays, orderGanttTasks } from "@/lib/construction/schedule-gantt";
import { buildSchedulePdf } from "@/lib/construction/schedule-pdf";
import type { ProjectRecord, TaskRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

async function projectByRef(supabase: NonNullable<Awaited<ReturnType<typeof requireAnyDuty>>["supabase"]>, ref: string) {
  const byCode = await supabase.from("projects").select("id, code, name, status, gate").eq("code", ref).maybeSingle();
  if (byCode.error) return { error: byCode.error.message, project: null };
  if (byCode.data) return { error: null, project: byCode.data as Pick<ProjectRecord, "id" | "code" | "name" | "status"> & { gate?: string | null } };
  const byId = await supabase.from("projects").select("id, code, name, status, gate").eq("id", ref).maybeSingle();
  if (byId.error) return { error: byId.error.message, project: null };
  return { error: null, project: (byId.data as (Pick<ProjectRecord, "id" | "code" | "name" | "status"> & { gate?: string | null }) | null) };
}

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireAnyDuty(["thi_cong", "quan_ly"]);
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
      code: task.code,
      subject: task.subject,
      depth: task.depth,
      visualGroup: task.visualGroup,
      plannedStart: task.plannedStart,
      plannedEnd: task.plannedEnd,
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
  if (calendar.overflow.length) {
    return jsonError(`Ngày hạng mục ${calendar.overflow.join(", ")} lệch quá xa, sửa ngày rồi xuất lại.`, 400);
  }
  const bytes = await buildSchedulePdf({
    projectName: found.project.name,
    projectCode: found.project.code,
    days: calendar.days,
    tasks: rows,
  });
  const ascii = found.project.code.replace(/[^\x20-\x7E]/g, "_");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="tien-do-${ascii}.pdf"; filename*=UTF-8''${encodeURIComponent(`tien-do-${found.project.code}.pdf`)}`,
    },
  });
}
