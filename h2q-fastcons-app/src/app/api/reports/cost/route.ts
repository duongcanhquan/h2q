import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireDuty } from "@/lib/data/people";
import { ratesVisible } from "@/lib/data/site-access";
import { scheduleMark, todayInHoChiMinh } from "@/lib/construction/rules";
import type { ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

function lineMoney(quantity: number, rate: number) {
  return Math.round(Number(quantity) * Number(rate || 0));
}

export async function GET(request: Request) {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const ref = new URL(request.url).searchParams.get("projectId") || "";
  if (!ref) return jsonError("Chọn công trình.", 400);

  const byCode = await gate.supabase.from("projects").select("id, code, name").eq("code", ref).maybeSingle();
  if (byCode.error) return jsonError(byCode.error.message, 400);
  const project = byCode.data as Pick<ProjectRecord, "id" | "code" | "name"> | null;
  if (!project) return jsonError("Không tìm thấy công trình.", 404);

  const [boq, measures, tasks, payments] = await Promise.all([
    gate.supabase.from("boq_items").select("planned_qty, rate").eq("project_id", project.id),
    gate.supabase.from("measurements").select("entry_kind, approval_status, certified, quantity, rate").eq("project_id", project.id),
    gate.supabase.from("tasks").select("planned_end, actual_end").eq("project_id", project.id),
    gate.supabase.from("payment_certificates").select("net").eq("project_id", project.id).eq("status", "confirmed"),
  ]);
  for (const result of [boq, measures, tasks, payments]) {
    if (result.error) return jsonError(result.error.message, 400);
  }

  const today = todayInHoChiMinh();
  const planned = ((boq.data || []) as { planned_qty: number; rate: number }[]).reduce(
    (sum, row) => sum + lineMoney(row.planned_qty, row.rate),
    0,
  );
  let executed = 0;
  let accepted = 0;
  for (const row of (measures.data || []) as {
    entry_kind: string;
    approval_status: string;
    certified: boolean;
    quantity: number;
    rate: number | null;
  }[]) {
    const amount = lineMoney(row.quantity, row.rate || 0);
    if (row.entry_kind === "thuc_hien" && row.approval_status === "Approved") executed += amount;
    if (row.entry_kind === "nghiem_thu" && row.certified) accepted += amount;
  }
  const lateTasks = ((tasks.data || []) as { planned_end: string | null; actual_end: string | null }[]).filter(
    (task) => scheduleMark({ plannedEnd: task.planned_end, actualEnd: task.actual_end }, today).mark === "tre",
  ).length;
  const confirmedNet = ((payments.data || []) as { net: number }[]).reduce((sum, row) => sum + Math.round(Number(row.net)), 0);

  const showRates = await ratesVisible(gate.supabase, gate.user.id);
  if (!showRates) {
    return NextResponse.json({ project, planned: 0, executed: 0, accepted: 0, lateTasks, confirmedNet: 0, ratesHidden: true });
  }
  return NextResponse.json({ project, planned, executed, accepted, lateTasks, confirmedNet, ratesHidden: false });
}
