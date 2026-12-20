import { NextResponse } from "next/server";
import { projectPhase, todayInHoChiMinh } from "@/lib/construction/rules";
import { geofenceRing, jsonError, loadSettings, requireUser } from "@/lib/data/field";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import { projectByCode } from "@/lib/data/registers";
import type { ProjectRecord, TaskRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const date = new URL(request.url).searchParams.get("date")?.slice(0, 10) || todayInHoChiMinh();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("Ngày không hợp lệ.", 400);
  try {
    const found = await projectByCode(gate.supabase, code, gate.user.id);
    if (!found) return jsonError("Không tìm thấy công trình.", 404);
    const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, found.id, found);
    if (hidden) return hidden;
    const supabase = gate.supabase;
    const [project, tasks, boq, diary, heads, staff, attendance, settings, workers] = await Promise.all([
      supabase.from("projects").select("name, status, gate, expected_start_date, geofence").eq("id", found.id).maybeSingle(),
      supabase.from("tasks").select("id, code, subject, parent_id, is_group, planned_start, planned_end, actual_start, actual_end, delay_reason, recovery_note").eq("project_id", found.id).order("code"),
      supabase.from("boq_items").select("id, code, description, task_id").eq("project_id", found.id),
      supabase.from("diaries").select("task_id, work_note, quantity, weather, site_condition, safety_status, incident_note, instruction_note, remedy_note, image_urls").eq("project_id", found.id).eq("diary_date", date),
      supabase.from("project_heads").select("id, title, detail").eq("project_id", found.id).order("sort_no"),
      supabase.from("project_staff").select("worker_id").eq("project_id", found.id),
      supabase.from("attendance").select("worker_id, work_date, status").eq("project_id", found.id).eq("work_date", date),
      loadSettings(supabase).catch(() => null),
      supabase.from("workers").select("id, full_name, role_title").order("full_name"),
    ]);
    if (project.error) return jsonError(project.error.message, 400);
    if (tasks.error) return jsonError(tasks.error.message, 400);
    if (diary.error) return jsonError(diary.error.message, 400);
    const full = (project.data || {}) as Pick<ProjectRecord, "name" | "status" | "gate" | "expected_start_date" | "geofence">;
    const lines = new Map<string, { name: string; code: string; description: string }[]>();
    if (!boq.error) {
      for (const item of (boq.data || []) as { id: string; code: string | null; description: string | null; task_id: string | null }[]) {
        if (!item.task_id) continue;
        const bucket = lines.get(item.task_id) || [];
        bucket.push({ name: item.id, code: item.code || "", description: item.description || "" });
        lines.set(item.task_id, bucket);
      }
    }
    const staffMissing = Boolean(staff.error && /project_staff|schema cache|does not exist/i.test(staff.error.message));
    if (staff.error && !staffMissing) return jsonError(staff.error.message, 400);
    if (attendance.error && !/schema cache|does not exist/i.test(attendance.error.message)) return jsonError(attendance.error.message, 400);
    const staffIds = new Set(staffMissing ? [] : ((staff.data || []) as { worker_id: string }[]).map((row) => row.worker_id));
    const staffWorkers = ((workers.data || []) as { id: string; full_name: string; role_title: string | null }[]).filter((row) => staffIds.has(row.id));
    const phase = projectPhase({
      status: full.status,
      gate: full.gate,
      expectedStart: full.expected_start_date,
      today: todayInHoChiMinh(),
    });
    return NextResponse.json({
      projectName: full.name || found.name,
      geofence: geofenceRing(full.geofence),
      gpsRequired: Boolean(settings?.gps_required),
      geofenceEnforcement: settings?.geofence_enforcement || "Off",
      phase,
      heads: heads.error ? [] : heads.data || [],
      tasks: ((tasks.data || []) as Pick<TaskRecord, "id" | "code" | "subject" | "parent_id" | "is_group" | "planned_start" | "planned_end" | "actual_start" | "actual_end" | "delay_reason" | "recovery_note">[]).map((task) => ({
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
        lines: lines.get(task.id) || [],
      })),
      rows: diary.data || [],
      workers: workers.error ? [] : staffWorkers,
      attendance: attendance.error ? [] : attendance.data || [],
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được ngày công trình.", 400);
  }
}
