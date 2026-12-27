import { NextResponse } from "next/server";
import { dutyLabel, type Duty } from "@/lib/construction/duties";
import { scheduleMark, todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import { jsonError, requireUser } from "@/lib/data/field";
import { assignedIds, loadAccess } from "@/lib/data/people";
import type { Db } from "@/lib/data/field";
import type { ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

function siteLabel(status: string) {
  const value = (status || "Open").toLowerCase();
  if (value.includes("prepar")) return "Đang chuẩn bị";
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

type Roll = {
  counts: Map<string, { total: number; done: number; late: number }>;
  pending: Map<string, number>;
  late: { project_id: string; subject: string; planned_end: string | null }[];
};

const ROLL_TTL_MS = 20_000;
const rollCache = new Map<string, { at: number } & Roll>();

function rollKey(ids: string[]) {
  return (ids.length > 1 ? ids.slice().sort() : ids).join(",");
}

async function loadRoll(supabase: Db, ids: string[], today: string): Promise<Roll> {
  if (!ids.length) return { counts: new Map(), pending: new Map(), late: [] };
  const key = rollKey(ids);
  const hit = rollCache.get(key);
  if (hit && Date.now() - hit.at < ROLL_TTL_MS) return hit;
  const fresh = await loadRollFresh(supabase, ids, today);
  const saved = { at: Date.now(), ...fresh };
  rollCache.set(key, saved);
  if (rollCache.size > 40) {
    const oldest = [...rollCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) rollCache.delete(oldest[0]);
  }
  return saved;
}

async function loadRollFresh(supabase: Db, ids: string[], today: string): Promise<Roll> {
  const allowed = new Set(ids);
  const rpc = await (supabase.rpc as unknown as (fn: string, args: { p_today: string }) => Promise<{ data: unknown; error: { message: string } | null }>)("overview_roll", { p_today: today });
  if (!rpc.error && rpc.data && typeof rpc.data === "object") {
    const body = rpc.data as {
      tasks?: { project_id: string; total: number; done: number; late: number }[];
      pending?: { project_id: string; count: number }[];
      late?: { project_id: string; subject: string; planned_end: string | null }[];
    };
    const counts = new Map<string, { total: number; done: number; late: number }>();
    for (const row of body.tasks || []) {
      if (allowed.has(row.project_id)) counts.set(row.project_id, { total: row.total, done: row.done, late: row.late });
    }
    const pending = new Map<string, number>();
    for (const row of body.pending || []) {
      if (allowed.has(row.project_id)) pending.set(row.project_id, row.count);
    }
    return { counts, pending, late: (body.late || []).filter((row) => allowed.has(row.project_id)) };
  }

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80));
  const tasks: { project_id: string; planned_end: string | null; actual_end: string | null }[] = [];
  const slips: { project_id: string }[] = [];
  const lateNames: { project_id: string; subject: string; planned_end: string | null }[] = [];
  for (const chunk of chunks) {
    const [taskPart, slipPart, latePart] = await Promise.all([
      supabase.from("tasks").select("project_id, planned_end, actual_end").eq("is_group", false).in("project_id", chunk),
      supabase.from("measurements").select("project_id").eq("approval_status", "Pending Approval").in("project_id", chunk),
      lateNames.length >= 40
        ? Promise.resolve({ data: [], error: null })
        : supabase.from("tasks").select("project_id, subject, planned_end").eq("is_group", false).is("actual_end", null).lt("planned_end", today).in("project_id", chunk).order("planned_end").limit(40),
    ]);
    if (taskPart.error) throw new Error(taskPart.error.message);
    if (slipPart.error) throw new Error(slipPart.error.message);
    if (latePart.error) throw new Error(latePart.error.message);
    tasks.push(...((taskPart.data || []) as { project_id: string; planned_end: string | null; actual_end: string | null }[]));
    slips.push(...((slipPart.data || []) as { project_id: string }[]));
    lateNames.push(...((latePart.data || []) as { project_id: string; subject: string; planned_end: string | null }[]));
  }
  const counts = new Map<string, { total: number; done: number; late: number }>();
  for (const row of tasks) {
    const bucket = counts.get(row.project_id) || { total: 0, done: 0, late: 0 };
    bucket.total += 1;
    if (row.actual_end) bucket.done += 1;
    else if (row.planned_end && row.planned_end < today) bucket.late += 1;
    counts.set(row.project_id, bucket);
  }
  const pending = new Map<string, number>();
  for (const row of slips) {
    pending.set(row.project_id, (pending.get(row.project_id) || 0) + 1);
  }
  return {
    counts,
    pending,
    late: lateNames.slice(0, 40),
  };
}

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
    const company = access.role === "superadmin";
    const seesPeople = company || access.duties.includes("nhan_su");
    const seesMoney = company || access.duties.includes("ke_toan") || access.duties.includes("ke_toan_truong");
    const [projects, profileRow, workers] = await Promise.all([
      supabase.from("projects").select("id, code, name, status, customer").order("name"),
      supabase.from("profiles").select("full_name, email, avatar_url").eq("id", user.id).maybeSingle(),
      supabase.from("workers").select("id").eq("profile_id", user.id),
    ]);
    const profile = profileRow.error && /avatar_url|schema cache|column/i.test(profileRow.error.message)
      ? await supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle()
      : profileRow;
    if (projects.error) return jsonError(projects.error.message, 400);
    const sites = ((projects.data || []) as Pick<ProjectRecord, "id" | "code" | "name" | "status" | "customer">[])
      .filter((site) => inScope(scope, site.id));
    const siteIds = new Set(sites.map((site) => site.id));
    const ids = [...siteIds];
    const empty = Promise.resolve({ data: [], error: null });
    const workerIdList = ((workers.error ? [] : workers.data || []) as { id: string }[]).map((row) => row.id);
    const [roll, surveys, todayAttendance, mineAttendance, certificates, directory, memberships] = await Promise.all([
      loadRoll(supabase, ids, today),
      company || !ids.length
        ? supabase.from("surveys").select("status, project_id")
        : supabase.from("surveys").select("status, project_id").in("project_id", ids),
      ids.length ? supabase.from("attendance").select("project_id, worker_id, status, start_time, end_time, checked_at, work_date").eq("work_date", today).in("project_id", ids) : empty,
      workerIdList.length ? supabase.from("attendance").select("project_id, worker_id, status, start_time, end_time, checked_at, work_date").in("worker_id", workerIdList).gte("work_date", monthStart).lte("work_date", today) : empty,
      seesMoney
        ? supabase.from("payment_certificates").select("project_id, status, net").in("status", ["draft", "submitted"])
        : empty,
      seesPeople
        ? supabase.from("profiles").select("id, app_role, duties")
        : empty,
      seesPeople
        ? supabase.from("project_members").select("user_id")
        : empty,
    ]);
    const nameOf = new Map(sites.map((site) => [site.id, site]));
    const taskCount = roll.counts;
    const pendingByProject = roll.pending;
    function sitePercent(id: string) {
      const bucket = taskCount.get(id);
      if (!bucket?.total) return 0;
      return Math.round((bucket.done / bucket.total) * 100);
    }

    const statusCount = new Map<string, number>();
    for (const site of sites) {
      const label = siteLabel(site.status);
      statusCount.set(label, (statusCount.get(label) || 0) + 1);
    }

    const progress = sites
      .filter((site) => siteLabel(site.status) === "Đang thi công")
      .map((site) => {
        return { code: site.code, name: site.name, customer: site.customer || "", percent: sitePercent(site.id), pending: pendingByProject.get(site.id) || 0 };
      })
      .sort((a, b) => a.percent - b.percent);

    const late = roll.late
      .map((task) => {
        const mark = scheduleMark({ plannedEnd: task.planned_end, actualEnd: null }, today);
        const site = nameOf.get(task.project_id);
        return { project: site?.code || "", name: site?.name || "", task: task.subject, days: mark.lateDays, mark: mark.mark };
      })
      .filter((task) => task.mark === "tre" && task.project)
      .sort((a, b) => b.days - a.days)
      .slice(0, 8);
    let lateTotal = 0;
    for (const bucket of taskCount.values()) lateTotal += bucket.late;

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
    const todayRows = (todayAttendance.error ? [] : todayAttendance.data || []) as ShiftRow[];
    let todayShift = { present: 0, late: 0, overtime: 0, absent: 0, ready: !todayAttendance.error };
    for (const row of todayRows) {
      if (!siteIds.has(row.project_id)) continue;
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

    const workerIds = new Set(workerIdList);
    const mineRows = (mineAttendance.error ? [] : mineAttendance.data || []) as ShiftRow[];
    const mineShift = { present: 0, absent: 0, late: 0, overtimeMinutes: 0, unconfirmed: 0, ready: !mineAttendance.error && !workers.error };
    for (const row of mineRows) {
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
        if (row.app_role === "superadmin") {
          admins += 1;
          continue;
        }
        if (!assigned.has(row.id)) unassigned += 1;
        for (const duty of row.duties || []) {
          if (duty === "thi_cong" || duty === "kiem_soat" || duty === "quan_ly" || duty === "bao_gia" || duty === "ke_toan" || duty === "ke_toan_truong" || duty === "nhan_su" || duty === "an_toan") {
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

    const works = sites.map((site) => {
      return {
        code: site.code,
        name: site.name,
        customer: site.customer || "",
        status: siteLabel(site.status),
        percent: sitePercent(site.id),
        pending: pendingByProject.get(site.id) || 0,
      };
    });

    const me = (profile.data || {}) as { full_name?: string | null; email?: string | null; avatar_url?: string | null };
    const avatar = profile.error ? "" : me.avatar_url || "";
    const pendingTotal = [...pendingByProject.values()].reduce((sum, count) => sum + count, 0);
    return NextResponse.json({
      company,
      viewer: {
        full_name: me.full_name || user.email || "",
        email: me.email || user.email || "",
        role: access.role,
        duties: access.role === "superadmin" ? ["Admin"] : access.duties.map((duty) => dutyLabel(duty)),
        opensProjects: company || access.duties.includes("thi_cong"),
        avatar,
      },
      works,
      mine: {
        linked: workerIds.size > 0,
        month: monthStart.slice(0, 7),
        ...mineShift,
      },
      cards: {
        sites: sites.length,
        openSites: statusCount.get("Đang thi công") || 0,
        pendingSlips: pendingTotal,
        lateTasks: lateTotal,
      },
      statuses: [...statusCount.entries()].map(([label, count]) => ({ label, count })),
      progress: progress.slice(0, 12),
      progressMore: Math.max(0, progress.length - 12),
      late,
      lateMore: Math.max(0, lateTotal - late.length),
      pending,
      field: [...fieldCount.entries()].map(([label, count]) => ({ label, count })),
      attendance: todayAttendance.error ? null : todayShift,
      roster,
      money,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được bảng điều khiển.", 400);
  }
}
