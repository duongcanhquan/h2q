import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { assignedIds } from "@/lib/data/people";
import { sheetsLocked } from "@/lib/construction/rules";
import { hideMoneyFields } from "@/lib/construction/office-money";
import { ratesVisible } from "@/lib/data/site-access";
import { fail, officeRead, officeWrite, projectByCode } from "@/lib/data/registers";
import type { BoqHeaderRow, BoqRecord, ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function GET() {
  const gate = await officeRead();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const [headers, items, projects] = await Promise.all([
      gate.supabase.from("boq_headers").select("*").order("created_at", { ascending: false }),
      gate.supabase.from("boq_items").select("id, project_id, code, description, boq_id, planned_qty, rate"),
      gate.supabase.from("projects").select("id, code, name"),
    ]);
    if (headers.error) return jsonError(headers.error.message, 400);
    if (items.error) return jsonError(items.error.message, 400);
    if (projects.error) return jsonError(projects.error.message, 400);
    const scope = await assignedIds(gate.supabase, gate.user.id);
    const showRates = await ratesVisible(gate.supabase, gate.user.id);
    const projectRows = (projects.data as Pick<ProjectRecord, "id" | "code" | "name">[]).filter((row) => !scope || scope.has(row.id));
    const projectById = new Map(projectRows.map((row) => [row.id, row]));
    const lines = (items.data || []) as Pick<BoqRecord, "boq_id" | "planned_qty" | "rate">[];
    const rows = ((headers.data || []) as BoqHeaderRow[]).filter((header) => !scope || scope.has(header.project_id)).map((header) => {
      const own = lines.filter((line) => line.boq_id === header.id);
      const amount = own.reduce((sum, line) => sum + Number(line.planned_qty) * Number(line.rate), 0);
      const project = projectById.get(header.project_id);
      return hideMoneyFields(
        { ...header, project_code: project?.code || "", project_name: project?.name || "", line_count: own.length, planned_amount: amount },
        ["planned_amount"],
        showRates,
      );
    });
    return NextResponse.json({
      rows,
      items: ((items.data || []) as { project_id: string; rate?: number }[])
        .filter((row) => !scope || scope.has(row.project_id))
        .map((row) => hideMoneyFields(row, ["rate"], showRates)),
      projects: projectRows,
      ratesHidden: !showRates,
    });
  } catch (err) {
    return fail(err, "Không tải được dự toán.");
  }
}

export async function POST(request: Request) {
  const gate = await officeWrite();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const project = await projectByCode(gate.supabase, String(body?.project_code || ""), gate.user.id).catch((err: Error) => err);
  if (project instanceof Error) return jsonError(project.message, 400);
  if (!project) return jsonError("Không tìm thấy công trình.", 404);
  const state = await gate.supabase.from("projects").select("status, gate").eq("id", project.id).maybeSingle();
  const sheet = (state.data || {}) as { status?: string; gate?: string };
  if (sheetsLocked(sheet.status, sheet.gate)) return jsonError("Công trình đã chạy, không lập thêm dự toán.", 400);
  const code = String(body?.code || "").trim();
  const title = String(body?.title || "").trim();
  if (!code || !title) return jsonError("Nhập mã và tên dự toán.", 400);
  const inserted = await gate.supabase.from("boq_headers").insert({
    project_id: project.id,
    code,
    title,
    revision: Number(body?.revision || 0) || 0,
    note: String(body?.note || "").trim() || null,
    status: "Draft",
  }).select("id").single();
  if (inserted.error) return jsonError(inserted.error.message.includes("duplicate") ? "Mã dự toán và lần sửa đã có." : inserted.error.message, 400);
  return NextResponse.json({ id: (inserted.data as { id: string }).id });
}
