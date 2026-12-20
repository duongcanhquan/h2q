import { NextResponse } from "next/server";
import { isCalendarDay, projectPhase, todayInHoChiMinh } from "@/lib/construction/rules";
import { jsonError, requireUser } from "@/lib/data/field";
import { requireDuty } from "@/lib/data/people";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import { projectByCode } from "@/lib/data/registers";
import type { ProjectHeadRow, ProjectRecord, SurveyRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function text(value: unknown) {
  const trimmed = String(value || "").trim();
  return trimmed || null;
}

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const found = await projectByCode(gate.supabase, code, gate.user.id);
  if (!found) return jsonError("Không tìm thấy công trình.", 404);
  const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, found.id);
  if (hidden) return hidden;
  const loaded = await gate.supabase.from("projects").select("*").eq("id", found.id).maybeSingle();
  if (loaded.error) return jsonError(loaded.error.message, 400);
  if (!loaded.data) return jsonError("Không tìm thấy công trình.", 404);
  const full = loaded.data as ProjectRecord;
  const [heads, survey, photos] = await Promise.all([
    gate.supabase.from("project_heads").select("id, title, detail, requirement, proposal, caution, sort_no").eq("project_id", found.id).order("sort_no"),
    gate.supabase.from("surveys").select("id, code, status, title").eq("project_id", found.id).order("created_at", { ascending: false }).limit(1),
    gate.supabase.from("documents").select("id, title, file_url, taken_on").eq("project_id", found.id).eq("kind", "hien_trang").order("taken_on", { ascending: false }).limit(12),
  ]);
  const headRows = heads.error ? [] : ((heads.data || []) as Pick<ProjectHeadRow, "id" | "title" | "detail" | "requirement" | "proposal" | "caution" | "sort_no">[]);
  const pack = survey.error ? null : ((survey.data || []) as Pick<SurveyRow, "id" | "code" | "status" | "title">[])[0] || null;
  const phase = projectPhase({
    status: full.status,
    gate: full.gate,
    expectedStart: full.expected_start_date,
    today: todayInHoChiMinh(),
  });
  return NextResponse.json({
    phase,
    gate: full.gate || "da_valid",
    validated_on: full.validated_on || null,
    requirement: full.requirement || "",
    proposal: full.proposal || "",
    caution: full.caution || "",
    heads: headRows,
    survey: pack,
    photos: photos.error ? [] : photos.data || [],
  });
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const project = await projectByCode(gate.supabase, code, gate.user.id);
  if (!project) return jsonError("Không tìm thấy công trình.", 404);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action || "");

  if (action === "head") {
    const title = String(body?.title || "").trim();
    if (!title) return jsonError("Nhập tên đầu mục.", 400);
    const inserted = await gate.supabase.from("project_heads").insert({
      project_id: project.id,
      title,
      detail: String(body?.detail || "").trim(),
      requirement: String(body?.requirement || "").trim(),
      proposal: String(body?.proposal || "").trim(),
      caution: String(body?.caution || "").trim(),
    }).select("id").single();
    if (inserted.error) {
      return jsonError(/schema cache|does not exist/i.test(inserted.error.message) ? "Chưa chạy file SQL kho dữ liệu trên Supabase." : inserted.error.message, 400);
    }
    const headId = (inserted.data as { id: string }).id;
    await gate.supabase.from("tasks").insert({
      project_id: project.id,
      code: `HM-${headId.slice(0, 4).toUpperCase()}`,
      subject: title,
      status: "Open",
    });
    return NextResponse.json({ id: headId });
  }

  if (action === "validate") {
    const start = text(body?.expected_start_date);
    const end = text(body?.expected_end_date);
    if (!start || !isCalendarDay(start)) return jsonError("Chọn ngày bắt đầu triển khai.", 400);
    if (end && !isCalendarDay(end)) return jsonError("Ngày kết thúc không hợp lệ.", 400);
    if (end && end < start) return jsonError("Ngày kết thúc không trước ngày bắt đầu.", 400);
    const updated = await gate.supabase.from("projects").update({
      gate: "da_valid",
      validated_on: todayInHoChiMinh(),
      expected_start_date: start,
      expected_end_date: end,
      lead_id: text(body?.lead_id),
      status: "Open",
    }).eq("id", project.id);
    if (updated.error) {
      return jsonError(/column|schema cache/i.test(updated.error.message) ? "Chưa chạy file SQL kho dữ liệu trên Supabase." : updated.error.message, 400);
    }
    const phase = projectPhase({ status: "Open", gate: "da_valid", expectedStart: start, today: todayInHoChiMinh() });
    return NextResponse.json({ phase });
  }

  return jsonError("Không rõ việc cần làm.", 400);
}
