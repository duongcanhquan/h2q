import { NextResponse } from "next/server";
import { jsonError, requireUser, type Db } from "@/lib/data/field";
import { denyHiddenSiteWork } from "@/lib/data/site-access";
import { projectByCode } from "@/lib/data/registers";
import { copyQuoteToBoq, surveyViewer } from "@/lib/data/surveys";
import type { SurveyAreaRow, SurveyFindingRow, SurveyPhotoRow, SurveyRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

async function projectSurvey(supabase: Db, projectId: string) {
  const deployed = await supabase.from("surveys").select("id, code, title, approach_note, status").eq("project_id", projectId).eq("status", "trien_khai").order("created_at", { ascending: false }).limit(1);
  if (deployed.error) return deployed;
  if ((deployed.data || []).length) return deployed;
  return supabase.from("surveys").select("id, code, title, approach_note, status").eq("project_id", projectId).order("created_at", { ascending: false }).limit(1);
}

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  try {
    const project = await projectByCode(gate.supabase, code, gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, project.id, project);
    if (hidden) return hidden;
    const surveyRes = await projectSurvey(gate.supabase, project.id);
    if (surveyRes.error) return jsonError(surveyRes.error.message, 400);
    const survey = ((surveyRes.data || []) as Pick<SurveyRow, "id" | "code" | "title" | "approach_note" | "status">[])[0] || null;
    const docsRes = await gate.supabase.from("documents").select("id, title, file_url, kind, taken_on").eq("project_id", project.id).eq("kind", "tep").order("taken_on", { ascending: false }).limit(40);
    if (docsRes.error) return jsonError(docsRes.error.message, 400);
    if (!survey) {
      return NextResponse.json({ survey: null, areas: [], findings: [], documents: docsRes.data || [] });
    }
    const [photos, findingRes, areaRes] = await Promise.all([
      gate.supabase.from("survey_photos").select("id, finding_id, file_url, note").eq("survey_id", survey.id).order("created_at"),
      gate.supabase.from("survey_findings").select("id, area_id, title, detail, method_note, sort_no").eq("survey_id", survey.id).order("sort_no"),
      gate.supabase.from("survey_areas").select("id, name, sort_no").eq("survey_id", survey.id).order("sort_no"),
    ]);
    if (photos.error) return jsonError(photos.error.message, 400);
    if (findingRes.error) return jsonError(findingRes.error.message, 400);
    if (areaRes.error) return jsonError(areaRes.error.message, 400);
    return NextResponse.json({
      survey: { id: survey.id, code: survey.code, title: survey.title, approach: survey.approach_note || "", status: survey.status },
      areas: ((areaRes.data || []) as Pick<SurveyAreaRow, "id" | "name">[]).map((area) => ({ id: area.id, name: area.name })),
      findings: ((findingRes.data || []) as Pick<SurveyFindingRow, "id" | "area_id" | "title" | "detail" | "method_note">[]).map((finding) => ({
        id: finding.id,
        areaId: finding.area_id || "",
        title: finding.title,
        detail: finding.detail,
        method: finding.method_note,
        photos: ((photos.data || []) as Pick<SurveyPhotoRow, "id" | "finding_id" | "file_url" | "note">[])
          .filter((photo) => photo.finding_id === finding.id)
          .map((photo) => ({ id: photo.id, url: photo.file_url, note: photo.note })),
      })),
      documents: docsRes.data || [],
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được khảo sát.", 400);
  }
}

export async function POST(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  try {
    const project = await projectByCode(gate.supabase, code, gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const hidden = await denyHiddenSiteWork(gate.supabase, gate.user.id, project.id, project);
    if (hidden) return hidden;
    const viewer = await surveyViewer(gate.supabase, gate.user.id);
    if (!viewer.manager) return jsonError("Chỉ quản lý mới chép khối lượng sang dự toán.", 403);
    const surveyRes = await projectSurvey(gate.supabase, project.id);
    if (surveyRes.error) return jsonError(surveyRes.error.message, 400);
    const survey = ((surveyRes.data || []) as Pick<SurveyRow, "id" | "status">[])[0] || null;
    if (!survey || survey.status !== "trien_khai") return NextResponse.json({ copied: 0 });
    const copied = await copyQuoteToBoq(gate.supabase, survey.id);
    return NextResponse.json({ copied });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không chép được khối lượng sang dự toán.", 400);
  }
}
