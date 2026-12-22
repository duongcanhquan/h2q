import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { assertChangeMove } from "@/lib/construction/rules";
import { assignedIds } from "@/lib/data/people";
import { hideMoneyFields } from "@/lib/construction/office-money";
import { ratesVisible } from "@/lib/data/site-access";
import { fail, officeRead, officeWrite, projectByCode } from "@/lib/data/registers";
import type { ProjectRecord, ScopeChangeRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function GET() {
  const gate = await officeRead();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const [changes, projects] = await Promise.all([
      gate.supabase.from("scope_changes").select("*").order("created_at", { ascending: false }),
      gate.supabase.from("projects").select("id, code, name").order("name"),
    ]);
    if (changes.error) return jsonError(changes.error.message, 400);
    if (projects.error) return jsonError(projects.error.message, 400);
    const scope = await assignedIds(gate.supabase, gate.user.id);
    const showRates = await ratesVisible(gate.supabase, gate.user.id);
    const projectRows = (projects.data as Pick<ProjectRecord, "id" | "code" | "name">[]).filter((row) => !scope || scope.has(row.id));
    const names = new Map(projectRows.map((row) => [row.id, row]));
    const rows = ((changes.data || []) as ScopeChangeRow[]).filter((row) => !scope || scope.has(row.project_id)).map((row) => {
      const project = names.get(row.project_id);
      return hideMoneyFields({ ...row, project_code: project?.code || "", project_name: project?.name || "" }, ["amount"], showRates);
    });
    return NextResponse.json({ rows, projects: projectRows, ratesHidden: !showRates });
  } catch (err) {
    return fail(err, "Không tải được phát sinh.");
  }
}

export async function POST(request: Request) {
  const gate = await officeWrite();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const project = await projectByCode(gate.supabase, String(body?.project_code || ""), gate.user.id).catch((err: Error) => err);
  if (project instanceof Error) return jsonError(project.message, 400);
  if (!project) return jsonError("Không tìm thấy công trình.", 404);
  const code = String(body?.code || "").trim();
  const title = String(body?.title || "").trim();
  const reason = String(body?.reason || "").trim();
  if (!code || !title) return jsonError("Nhập mã và tên phát sinh.", 400);
  if (!reason) return jsonError("Phát sinh phải có lý do.", 400);
  const inserted = await gate.supabase.from("scope_changes").insert({
    project_id: project.id,
    code,
    title,
    reason,
    amount: Number(body?.amount || 0) || 0,
    status: "Draft",
  }).select("id").single();
  if (inserted.error) return jsonError(inserted.error.message.includes("duplicate") ? "Mã phát sinh đã có." : inserted.error.message, 400);
  return NextResponse.json({ id: (inserted.data as { id: string }).id });
}

export async function PATCH(request: Request) {
  const gate = await officeWrite();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as { id?: string; status?: string; decisionNote?: string } | null;
  const status = String(body?.status || "");
  if (!body?.id) return jsonError("Thiếu phát sinh.", 400);
  const current = await gate.supabase.from("scope_changes").select("status, reason").eq("id", body.id).maybeSingle();
  if (current.error) return jsonError(current.error.message, 400);
  const row = current.data as { status: string; reason: string | null } | null;
  const note = String(body?.decisionNote || "").trim();
  try {
    assertChangeMove(row?.status || "", status, { reason: row?.reason || "", decisionNote: note });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không chuyển được trạng thái phát sinh.", 400);
  }
  const updated = await gate.supabase.from("scope_changes").update({ status, decision_note: note || null }).eq("id", body.id);
  if (updated.error) return jsonError(updated.error.message, 400);
  return NextResponse.json({ id: body.id, status });
}
