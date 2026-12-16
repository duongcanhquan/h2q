import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { buildWeeklyBook, type WeeklySource } from "@/lib/construction/weekly-report";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";
import { projectByCode } from "@/lib/data/registers";

export const runtime = "nodejs";

type DiaryRow = {
  diary_date: string;
  task_id: string | null;
  work_note: string | null;
  quantity: number | null;
  weather: string | null;
  site_condition: string | null;
  safety_status: string | null;
  incident_note: string | null;
  instruction_note: string | null;
  image_urls: string[] | null;
};

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const code = url.searchParams.get("project") || "";
  const from = (url.searchParams.get("from") || "").slice(0, 10);
  const to = (url.searchParams.get("to") || "").slice(0, 10);
  if (!code || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) {
    return jsonError("Chọn công trình và khoảng ngày hợp lệ.", 400);
  }
  if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 62 * 86400000) {
    return jsonError("Khoảng báo cáo tối đa 62 ngày.", 400);
  }
  try {
    const project = await projectByCode(gate.supabase, code, gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const full = await gate.supabase.from("projects").select("name, customer, requirement, company, summary_note").eq("id", project.id).maybeSingle();
    const info = (full.data || {}) as { name?: string; customer?: string | null; requirement?: string | null; company?: string | null; summary_note?: string | null };
    const [listed, attendance, tasks, boq, measures] = await Promise.all([
      gate.supabase
        .from("diaries")
        .select("task_id, diary_date, work_note, quantity, weather, site_condition, safety_status, incident_note, instruction_note, image_urls")
        .eq("project_id", project.id)
        .gte("diary_date", from)
        .lte("diary_date", to)
        .order("diary_date"),
      gate.supabase.from("attendance").select("work_date, status, crew_id, worker_id").eq("project_id", project.id).gte("work_date", from).lte("work_date", to),
      gate.supabase.from("tasks").select("id, code, subject, parent_id, is_group, recovery_note").eq("project_id", project.id),
      gate.supabase.from("boq_items").select("id, task_id, planned_qty").eq("project_id", project.id),
      gate.supabase.from("measurements").select("boq_item_id, measurement_date, quantity, entry_kind, approval_status").eq("project_id", project.id).lte("measurement_date", to),
    ]);
    if (listed.error) return jsonError(listed.error.message, 400);
    if (attendance.error) return jsonError(attendance.error.message, 400);
    if (tasks.error) return jsonError(tasks.error.message, 400);
    if (boq.error) return jsonError(boq.error.message, 400);
    if (measures.error) return jsonError(measures.error.message, 400);
    const crewIds = [...new Set(((attendance.data || []) as { crew_id?: string | null }[]).map((row) => row.crew_id).filter(Boolean))] as string[];
    const crewList = crewIds.length
      ? await gate.supabase.from("crews").select("id, name").in("id", crewIds)
      : { data: [], error: null };
    if (crewList.error) return jsonError(crewList.error.message, 400);
    const source: WeeklySource = {
      projectName: info.name || project.name || code,
      customer: info.customer || "",
      requirement: info.requirement || "",
      company: info.company || "",
      summaryNote: info.summary_note || "",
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
      diaries: ((listed.data || []) as DiaryRow[]).map((row) => ({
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
    const book = buildWeeklyBook(source);
    const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${code}-bao-cao-${from}-${to}.xlsx"`,
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không xuất được báo cáo.", 400);
  }
}
