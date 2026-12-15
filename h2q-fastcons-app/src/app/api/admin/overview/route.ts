import { NextResponse } from "next/server";
import { scheduleMark, todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import { addToLedger, emptyLedger, jsonError } from "@/lib/data/field";
import { requireAdmin } from "@/lib/data/people";
import type { MeasurementRecord, ProjectRecord, TaskRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

function siteLabel(status: string) {
  const value = (status || "Open").toLowerCase();
  if (value === "open" || value.includes("progress")) return "Đang thi công";
  if (value.includes("hold")) return "Tạm dừng";
  if (value.includes("complet")) return "Hoàn thành";
  if (value.includes("cancel")) return "Đã hủy";
  return status || "Đang thi công";
}

const FIELD_LABEL: Record<string, string> = {
  mo: "Đang kiểm tra",
  da_gui: "Đã gửi kiểm tra",
  dang_bao_gia: "Đang báo giá",
  da_bao_gia: "Đã chốt giá",
  trien_khai: "Đã triển khai",
  khong_lam: "Không làm",
};

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase } = gate;
  const today = todayInHoChiMinh();
  try {
    const [projects, tasks, boq, slips, surveys, people, attendance] = await Promise.all([
      supabase.from("projects").select("id, code, name, status, customer").order("name"),
      supabase.from("tasks").select("project_id, code, subject, is_group, planned_end, actual_end").eq("is_group", false),
      supabase.from("boq_items").select("project_id, planned_qty"),
      supabase.from("measurements").select("project_id, quantity, entry_kind, approval_status").in("approval_status", ["Approved", "Pending Approval"]),
      supabase.from("surveys").select("status"),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("attendance").select("status, start_time, end_time").eq("work_date", today),
    ]);
    if (projects.error) return jsonError(projects.error.message, 400);
    if (tasks.error) return jsonError(tasks.error.message, 400);
    if (boq.error) return jsonError(boq.error.message, 400);
    if (slips.error) return jsonError(slips.error.message, 400);
    const sites = (projects.data || []) as Pick<ProjectRecord, "id" | "code" | "name" | "status" | "customer">[];
    const nameOf = new Map(sites.map((site) => [site.id, site]));

    const planned = new Map<string, number>();
    for (const row of (boq.error ? [] : boq.data || []) as { project_id: string; planned_qty: number }[]) {
      planned.set(row.project_id, (planned.get(row.project_id) || 0) + Number(row.planned_qty || 0));
    }
    const done = new Map<string, ReturnType<typeof emptyLedger>>();
    const pendingByProject = new Map<string, number>();
    for (const row of (slips.error ? [] : slips.data || []) as Pick<MeasurementRecord, "project_id" | "quantity" | "entry_kind" | "approval_status">[]) {
      if (row.approval_status === "Pending Approval") {
        pendingByProject.set(row.project_id, (pendingByProject.get(row.project_id) || 0) + 1);
      }
      const ledger = done.get(row.project_id) || emptyLedger();
      addToLedger(ledger, row);
      done.set(row.project_id, ledger);
    }

    const statusCount = new Map<string, number>();
    for (const site of sites) {
      const label = siteLabel(site.status);
      statusCount.set(label, (statusCount.get(label) || 0) + 1);
    }

    const progress = sites
      .filter((site) => siteLabel(site.status) === "Đang thi công")
      .map((site) => {
        const plan = planned.get(site.id) || 0;
        const made = done.get(site.id)?.executed || 0;
        const percent = plan > 0 ? Math.round((made / plan) * 100) : 0;
        return { code: site.code, name: site.name, customer: site.customer || "", percent, pending: pendingByProject.get(site.id) || 0 };
      })
      .sort((a, b) => a.percent - b.percent);

    const lateAll = ((tasks.error ? [] : tasks.data || []) as Pick<TaskRecord, "project_id" | "code" | "subject" | "planned_end" | "actual_end">[])
      .map((task) => {
        const mark = scheduleMark({ plannedEnd: task.planned_end, actualEnd: task.actual_end }, today);
        const site = nameOf.get(task.project_id);
        return { project: site?.code || "", name: site?.name || "", task: task.subject, days: mark.lateDays, mark: mark.mark };
      })
      .filter((task) => task.mark === "tre")
      .sort((a, b) => b.days - a.days);
    const late = lateAll.slice(0, 8);

    const pending = [...pendingByProject.entries()]
      .map(([id, count]) => ({ project: nameOf.get(id)?.code || "", name: nameOf.get(id)?.name || "", count }))
      .filter((row) => row.project)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const fieldCount = new Map<string, number>();
    for (const row of (surveys.error ? [] : surveys.data || []) as { status: string }[]) {
      const label = FIELD_LABEL[row.status] || row.status;
      fieldCount.set(label, (fieldCount.get(label) || 0) + 1);
    }

    let shift = { present: 0, late: 0, overtime: 0, absent: 0, ready: !attendance.error };
    if (!attendance.error) {
      for (const row of (attendance.data || []) as { status: string; start_time: string | null; end_time: string | null }[]) {
        if (row.status === "Vắng") {
          shift.absent += 1;
          continue;
        }
        shift.present += 1;
        if (row.start_time && row.end_time) {
          try {
            const mark = workShift(String(row.start_time).slice(0, 5), String(row.end_time).slice(0, 5));
            if (mark.late) shift.late += 1;
            if (mark.overtimeMinutes > 0) shift.overtime += 1;
          } catch {
            shift.ready = false;
          }
        }
      }
    }

    const pendingTotal = [...pendingByProject.values()].reduce((sum, count) => sum + count, 0);
    return NextResponse.json({
      cards: {
        sites: sites.length,
        openSites: statusCount.get("Đang thi công") || 0,
        pendingSlips: pendingTotal,
        lateTasks: lateAll.length,
        people: people.count || 0,
      },
      statuses: [...statusCount.entries()].map(([label, count]) => ({ label, count })),
      progress: progress.slice(0, 12),
      progressMore: Math.max(0, progress.length - 12),
      late,
      lateMore: Math.max(0, lateAll.length - late.length),
      pending,
      field: [...fieldCount.entries()].map(([label, count]) => ({ label, count })),
      attendance: attendance.error ? null : shift,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được bảng điều khiển.", 400);
  }
}
