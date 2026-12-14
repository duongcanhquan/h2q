import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { surveyFailure } from "@/lib/data/surveys";
import { assertSurveyPhoto } from "@/lib/construction/rules";
import { shrinkImage } from "@/lib/media/shrink";
import { storeFile } from "@/lib/storage/files";
import type { SurveyRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const id = decodeURIComponent((await params).id);
  const form = await request.formData();
  const file = form.get("file");
  const note = String(form.get("note") || "");
  const findingId = String(form.get("findingId") || "");
  if (!(file instanceof File) || file.size <= 0) return jsonError("Chưa chọn ảnh.", 400);
  if (file.size > 15 * 1024 * 1024) return jsonError("Ảnh lớn hơn 15 MB.", 400);
  const looksImage = file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (!looksImage) return jsonError("Chỉ nhận file ảnh.", 400);
  try {
    assertSurveyPhoto(note);
    const found = await gate.supabase.from("surveys").select("id, status").eq("id", id).maybeSingle();
    if (found.error) return jsonError(found.error.message, 400);
    const survey = found.data as Pick<SurveyRow, "id" | "status"> | null;
    if (!survey) return jsonError("Không có gói khảo sát.", 404);
    if (survey.status !== "mo") return jsonError("Gói đã gửi thì không thêm ảnh.", 400);
    if (!findingId) return jsonError("Chọn vấn đề trước khi thêm ảnh.", 400);
    const finding = await gate.supabase.from("survey_findings").select("id").eq("id", findingId).eq("survey_id", id).maybeSingle();
    if (finding.error) return jsonError(finding.error.message, 400);
    if (!finding.data) return jsonError("Vấn đề không thuộc gói này.", 400);
    const slim = await shrinkImage(new Uint8Array(await file.arrayBuffer()), file.name, file.type || "image/jpeg");
    const stored = await storeFile("hien-truong", slim.name, slim.bytes, slim.type);
    const inserted = await gate.supabase
      .from("survey_photos")
      .insert({ survey_id: id, finding_id: findingId, file_url: stored.url, note: note.trim(), created_by: gate.user.id })
      .select("id, file_url, note")
      .single();
    if (inserted.error) return jsonError(inserted.error.message, 400);
    const row = inserted.data as { id: string; file_url: string; note: string };
    return NextResponse.json({ id: row.id, url: row.file_url, note: row.note });
  } catch (err) {
    return surveyFailure(err instanceof Error ? err.message : "Không lưu được ảnh.");
  }
}
