import { NextResponse } from "next/server";
import { dutyLabel, type Duty } from "@/lib/construction/duties";
import { scheduleMark, todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import { addToLedger, emptyLedger, jsonError, requireUser } from "@/lib/data/field";
import { assignedIds, loadAccess } from "@/lib/data/people";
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

function inScope(scope: Set<string> | null, projectId: string | null | undefined) {
  if (!scope) return true;
  return Boolean(projectId && scope.has(projectId));
}

export async function GET() {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase, user } = gate;
  const today = todayInHoChiMinh();
  const monthStart = `${today.slice(0, 8)}01`;
  try {
    const access = await loadAccess(supabase, user.id);
    const scope = await assignedIds(supabase, user.id);
    const company = access.role === "admin";
    const seesPeople = company || access.duties.includes("nhan_su");
    const seesMoney = company || access.duties.includes("ke_toan");
    const [projects, profile, workers] = await Promise.all([
      supabase.from("projects").select("id, code, name, status, customer").order("name"),
      supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle(),
      supabase.from("workers").select("id").eq("profile_id", user.id),
    ]);
    if (projects.error) return jsonError(projects.error.message, 400);
    const sites = ((projects.data || []) as Pick<ProjectRecord, "id" | "code" | "name" | "status" | "customer">[])
      .filter((site) => inScope(scope, site.id));
    const siteIds = new Set(sites.map((site) => site.id));
    const ids = [...siteIds];
    const empty = Promise.resolve({ data: [], error: null });
    const [tasks, boq, slips, surveys, attendance, certificates, directory, memberships, photos] = await Promise.all([
      ids.length ? supabase.from("tasks").select("project_id, code, subject, is_group, planned_end, actual_end").eq("is_group", false).in("project_id", ids) : empty,
      ids.length ? supabase.from("boq_items").select("project_id, planned_qty").in("project_id", ids) : empty,
      ids.length ? supabase.from("measurements").select("project_id, quantity, entry_kind, approval_status").in("approval_status", ["Approved", "Pending Approval"]).in("project_id", ids) : empty,
      supabase.from("surveys").select("status, project_id"),
      ids.length ? supabase.from("attendance").select("project_id, worker_id, status, start_time, end_time, checked_at, work_date").gte("work_date", monthStart).lte("work_date", today).in("project_id", ids) : empty,
      seesMoney
        ? supabase.from("payment_certificates").select("project_id, status, net").in("status", ["draft", "submitted"])
        : empty,
      seesPeople
        ? supabase.from("profiles").select("id, app_role, duties")
        : empty,
      seesPeople
        ? supabase.from("project_members").select("user_id")
        : empty,
      ids.length ? supabase.from("documents").select("project_id, title, file_url, kind").in("kind", ["hien_trang", "tien_do"]).in("project_id", ids).order("taken_on", { ascending: false }).limit(36) : empty,
    ]);
    if (tasks.error) return jsonError(tasks.error.message, 400);
    if (boq.error) return jsonError(boq.error.message, 400);
    if (slips.error) return jsonError(slips.error.message, 400);
    const nameOf = new Map(sites.map((site) => [site.id, site]));

    const planned = new Map<string, number>();
    for (const row of (boq.data || []) as { project_id: string; planned_qty: number }[]) {
      if (!siteIds.has(row.project_id)) continue;
      planned.set(row.project_id, (planned.get(row.project_id) || 0) + Number(row.planned_qty || 0));
    }
    const done = new Map<string, ReturnType<typeof emptyLedger>>();
    const pendingByProject = new Map<string, number>();
    for (const row of (slips.data || []) as Pick<MeasurementRecord, "project_id" | "quantity" | "entry_kind" | "approval_status">[]) {
      if (!siteIds.has(row.project_id)) continue;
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

    const lateAll = ((tasks.data || []) as Pick<TaskRecord, "project_id" | "code" | "subject" | "planned_end" | "actual_end">[])
      .filter((task) => siteIds.has(task.project_id))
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
    for (const row of (surveys.error ? [] : surveys.data || []) as { status: string; project_id: string | null }[]) {
      if (!inScope(scope, row.project_id)) continue;
      const label = FIELD_LABEL[row.status] || row.status;
      fieldCount.set(label, (fieldCount.get(label) || 0) + 1);
    }

    type ShiftRow = { project_id: string; worker_id: string; status: string; start_time: string | null; end_time: string | null; checked_at: string | null; work_date: string };
    const shifts = (attendance.error ? [] : attendance.data || []) as ShiftRow[];
    let todayShift = { present: 0, late: 0, overtime: 0, absent: 0, ready: !attendance.error };
    for (const row of shifts) {
      if (row.work_date !== today || !siteIds.has(row.project_id)) continue;
      if (row.status === "Vắng") {
        todayShift.absent += 1;
        continue;
      }
      todayShift.present += 1;
      if (row.start_time && row.end_time) {
        try {
          const mark = workShift(String(row.start_time).slice(0, 5), String(row.end_time).slice(0, 5));
          if (mark.late) todayShift.late += 1;
          if (mark.overtimeMinutes > 0) todayShift.overtime += 1;
        } catch {
          todayShift.ready = false;
        }
      }
    }

    const workerIds = new Set(((workers.error ? [] : workers.data || []) as { id: string }[]).map((row) => row.id));
    const mineShift = { present: 0, absent: 0, late: 0, overtimeMinutes: 0, unconfirmed: 0, ready: !attendance.error && !workers.error };
    for (const row of shifts) {
      if (!workerIds.has(row.worker_id)) continue;
      if (row.status === "Vắng") {
        mineShift.absent += 1;
        continue;
      }
      mineShift.present += 1;
      if (!row.checked_at) mineShift.unconfirmed += 1;
      if (row.start_time && row.end_time) {
        try {
          const mark = workShift(String(row.start_time).slice(0, 5), String(row.end_time).slice(0, 5));
          if (mark.late) mineShift.late += 1;
          mineShift.overtimeMinutes += mark.overtimeMinutes;
        } catch {
          mineShift.ready = false;
        }
      }
    }

    let money: { open: number; net: number } | null = null;
    if (seesMoney && !certificates.error) {
      let open = 0;
      let net = 0;
      for (const row of (certificates.data || []) as { project_id: string; net: number }[]) {
        if (!siteIds.has(row.project_id)) continue;
        open += 1;
        net += Math.round(Number(row.net || 0));
      }
      money = { open, net };
    }

    let roster: { admins: number; people: number; unassigned: number; duties: { label: string; count: number }[] } | null = null;
    if (seesPeople && !directory.error && !memberships.error) {
      const assigned = new Set(((memberships.data || []) as { user_id: string }[]).map((row) => row.user_id));
      const dutyCount = new Map<Duty, number>();
      let admins = 0;
      let unassigned = 0;
      for (const row of (directory.data || []) as { id: string; app_role: string; duties: string[] | null }[]) {
        if (row.app_role === "admin") {
          admins += 1;
          continue;
        }
        if (!assigned.has(row.id)) unassigned += 1;
        for (const duty of row.duties || []) {
          if (duty === "thi_cong" || duty === "kiem_soat" || duty === "quan_ly" || duty === "bao_gia" || duty === "ke_toan" || duty === "nhan_su") {
            dutyCount.set(duty, (dutyCount.get(duty) || 0) + 1);
          }
        }
      }
      roster = {
        admins,
        people: (directory.data || []).length,
        unassigned,
        duties: [...dutyCount.entries()].map(([duty, count]) => ({ label: dutyLabel(duty), count })),
      };
    }

    const gallery: { url: string; title: string; code: string; name: string }[] = [];
    const cover = new Map<string, string>();
    if (!photos.error) {
      for (const row of (photos.data || []) as { project_id: string | null; title: string | null; file_url: string | null; kind: string }[]) {
        if (!row.file_url || !row.project_id || !siteIds.has(row.project_id)) continue;
        const site = nameOf.get(row.project_id);
        if (!cover.has(row.project_id)) cover.set(row.project_id, row.file_url);
        if (gallery.length < 12) gallery.push({ url: row.file_url, title: row.title || "", code: site?.code || "", name: site?.name || "" });
      }
    }
    const works = sites.map((site) => {
      const plan = planned.get(site.id) || 0;
      const made = done.get(site.id)?.executed || 0;
      return {
        code: site.code,
        name: site.name,
        customer: site.customer || "",
        status: siteLabel(site.status),
        percent: plan > 0 ? Math.round((made / plan) * 100) : 0,
        pending: pendingByProject.get(site.id) || 0,
        photo: cover.get(site.id) || "",
      };
    });

    const avatarRow = await supabase.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle();
    const me = (profile.data || {}) as { full_name?: string | null; email?: string | null };
    const avatar = avatarRow.error ? "" : ((avatarRow.data || {}) as { avatar_url?: string | null }).avatar_url || "";
    const pendingTotal = [...pendingByProject.values()].reduce((sum, count) => sum + count, 0);
    return NextResponse.json({
      company,
      viewer: {
        full_name: me.full_name || user.email || "",
        email: me.email || user.email || "",
        role: access.role,
        duties: access.role === "admin" ? ["Admin"] : access.duties.map((duty) => dutyLabel(duty)),
        opensProjects: company || access.duties.includes("thi_cong"),
        avatar,
      },
      works,
      gallery,
      mine: {
        linked: workerIds.size > 0,
        month: monthStart.slice(0, 7),
        projects: sites.map((site) => ({ code: site.code, name: site.name })),
        ...mineShift,
      },
      cards: {
        sites: sites.length,
        openSites: statusCount.get("Đang thi công") || 0,
        pendingSlips: pendingTotal,
        lateTasks: lateAll.length,
      },
      statuses: [...statusCount.entries()].map(([label, count]) => ({ label, count })),
      progress: progress.slice(0, 12),
      progressMore: Math.max(0, progress.length - 12),
      late,
      lateMore: Math.max(0, lateAll.length - late.length),
      pending,
      field: [...fieldCount.entries()].map(([label, count]) => ({ label, count })),
      attendance: attendance.error ? null : todayShift,
      roster,
      money,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được bảng điều khiển.", 400);
  }
}
