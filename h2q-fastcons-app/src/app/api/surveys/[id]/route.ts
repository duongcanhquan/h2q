import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { callSurvey, callSurveyId, copyQuoteToBoq, surveyFailure, surveyViewer } from "@/lib/data/surveys";
import {
  assertAreaName,
  assertQuoteReady,
  assertSurveyDeploy,
  assertSurveyForward,
  assertSurveySubmit,
  assertQuoteRejection,
  isCalendarDay,
  parseQuantity,
  quoteLineAmount,
  quoteLinesFromFindings,
} from "@/lib/construction/rules";
import { removeStoredFile, storedKeyFromUrl } from "@/lib/storage/files";
import type { CustomerQuoteLineRow, CustomerQuoteRow, Json, SurveyAreaRow, SurveyFindingRow, SurveyPhotoRow, SurveyRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

type QuoteLineInput = { code?: unknown; description?: unknown; unit?: unknown; qty?: unknown; rate?: unknown; findingId?: unknown };

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const id = decodeURIComponent((await params).id);
  try {
    const viewer = await surveyViewer(gate.supabase, gate.user.id);
    const { supabase } = gate;
    const fieldOnly = new URL(_request.url).searchParams.get("scope") === "field";
    const found = await supabase.from("surveys").select("*").eq("id", id).maybeSingle();
    if (found.error) return jsonError(found.error.message, 400);
    const survey = found.data as SurveyRow | null;
    if (!survey) return jsonError("Không có gói khảo sát.", 404);
    const [photos, assignees, findingRes, areaRes, rosterRes, projectRes, docsRes] = await Promise.all([
      supabase.from("survey_photos").select("id, finding_id, file_url, note, created_at").eq("survey_id", id).order("created_at"),
      supabase.from("survey_assignees").select("user_id").eq("survey_id", id),
      supabase.from("survey_findings").select("id, area_id, title, detail, method_note, sort_no").eq("survey_id", id).order("sort_no"),
      supabase.from("survey_areas").select("id, name, sort_no").eq("survey_id", id).order("sort_no"),
      supabase.rpc("survey_roster", { p_id: id }),
      survey.project_id
        ? supabase.from("projects").select("code").eq("id", survey.project_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      survey.project_id && viewer.canQuote && !fieldOnly
        ? supabase.from("documents").select("id, title, file_url, kind, taken_on").eq("project_id", survey.project_id).eq("kind", "tep").order("taken_on", { ascending: false }).limit(40)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (photos.error) return jsonError(photos.error.message, 400);
    if (assignees.error) return jsonError(assignees.error.message, 400);
    if (findingRes.error) return jsonError(findingRes.error.message, 400);
    if (areaRes.error) return jsonError(areaRes.error.message, 400);
    const roster = rosterRes.error ? [] : rosterRes.data;
    const projectCode = (projectRes.data as { code?: string } | null)?.code || "";

    let quote: { note: string; lines: { code: string; description: string; unit: string; qty: number; rate: number; amount: number }[]; total: number } | null = null;
    if (viewer.canQuote && !fieldOnly) {
      const header = await supabase.from("customer_quotes").select("id, note").eq("survey_id", id).maybeSingle();
      if (header.error) return jsonError(header.error.message, 400);
      const saved = header.data as Pick<CustomerQuoteRow, "id" | "note"> | null;
      const lineRes = saved
        ? await supabase.from("customer_quote_lines").select("code, description, unit, qty, rate, amount, sort_no, finding_id").eq("quote_id", saved.id).order("sort_no")
        : { data: [], error: null };
      if (lineRes.error) return jsonError(lineRes.error.message, 400);
      const lines = ((lineRes.data || []) as Pick<CustomerQuoteLineRow, "code" | "description" | "unit" | "qty" | "rate" | "amount" | "finding_id">[]).map((line) => ({
        code: line.code,
        description: line.description,
        unit: line.unit,
        qty: Number(line.qty),
        rate: Number(line.rate),
        amount: Number(line.amount),
        findingId: line.finding_id || "",
      }));
      quote = { note: saved?.note || "", lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
    }

    return NextResponse.json({
      viewer,
      survey: {
        id: survey.id,
        code: survey.code,
        title: survey.title,
        clientName: survey.client_name,
        address: survey.address,
        status: survey.status,
        approach: survey.approach_note,
        decision: survey.decision || "cho",
        decisionNote: survey.decision_note || "",
        projectCode,
      },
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
      assignees: ((assignees.data || []) as { user_id: string }[]).map((row) => row.user_id),
      people: Array.isArray(roster) ? roster : [],
      quote,
      documents: docsRes.error ? [] : docsRes.data || [],
    });
  } catch (err) {
    return surveyFailure(err instanceof Error ? err.message : "Không tải được gói khảo sát.");
  }
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const id = decodeURIComponent((await params).id);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action || "");
  try {
    const viewer = await surveyViewer(gate.supabase, gate.user.id);
    const found = await gate.supabase.from("surveys").select("id, status, approach_note").eq("id", id).maybeSingle();
    if (found.error) return jsonError(found.error.message, 400);
    const survey = found.data as Pick<SurveyRow, "id" | "status" | "approach_note"> | null;
    if (!survey) return jsonError("Không có gói khảo sát.", 404);

    if (action === "note") {
      await callSurvey(gate.supabase, "save_survey_note", { id, approach_note: String(body?.approach || "") } as Json);
      return NextResponse.json({ ok: true });
    }
    if (action === "assign") {
      if (!viewer.manager) return jsonError("Chỉ quản lý mới giao được việc khảo sát.", 403);
      const assignees = Array.isArray(body?.assignees) ? body.assignees.map((item) => String(item)) : [];
      await callSurvey(gate.supabase, "assign_survey", { id, assignees } as Json);
      return NextResponse.json({ ok: true });
    }
    if (action === "area" || action === "rename_area") {
      if (survey.status !== "mo") return jsonError("Gói đã gửi thì không sửa khu vực.", 400);
      const name = String(body?.name || "").trim();
      const areaId = String(body?.areaId || "").trim();
      const listed = await gate.supabase.from("survey_areas").select("id, name").eq("survey_id", id);
      if (listed.error) return jsonError(listed.error.message, 400);
      const names = ((listed.data || []) as Pick<SurveyAreaRow, "id" | "name">[])
        .filter((area) => area.id !== areaId)
        .map((area) => area.name);
      assertAreaName(name, names);
      if (action === "rename_area") {
        const updated = await gate.supabase.from("survey_areas").update({ name }).eq("id", areaId).eq("survey_id", id).select("id");
        if (updated.error) return jsonError(updated.error.message, 400);
        if (!updated.data?.length) return jsonError("Không có khu vực này trong gói.", 404);
        return NextResponse.json({ ok: true });
      }
      const inserted = await gate.supabase.from("survey_areas").insert({ survey_id: id, name, sort_no: names.length + 1 }).select("id").single();
      if (inserted.error) return jsonError(inserted.error.message, 400);
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    if (action === "delete_area") {
      if (survey.status !== "mo") return jsonError("Gói đã gửi thì không xóa khu vực.", 400);
      const removed = await gate.supabase.from("survey_areas").delete().eq("id", String(body?.areaId || "")).eq("survey_id", id);
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ ok: true });
    }
    if (action === "finding") {
      if (survey.status !== "mo") return jsonError("Gói đã gửi thì không thêm vấn đề.", 400);
      const title = String(body?.title || "").trim();
      const areaId = String(body?.areaId || "").trim();
      if (!title) return jsonError("Nhập tên vấn đề kiểm tra.", 400);
      if (!areaId) return jsonError("Chọn khu vực cho vấn đề.", 400);
      const area = await gate.supabase.from("survey_areas").select("id").eq("id", areaId).eq("survey_id", id).maybeSingle();
      if (area.error) return jsonError(area.error.message, 400);
      if (!area.data) return jsonError("Khu vực không thuộc gói này.", 400);
      const count = await gate.supabase.from("survey_findings").select("id", { count: "exact", head: true }).eq("survey_id", id);
      if (count.error) return jsonError(count.error.message, 400);
      const inserted = await gate.supabase.from("survey_findings").insert({
        survey_id: id,
        area_id: areaId,
        title,
        detail: String(body?.detail || "").trim(),
        method_note: String(body?.method || "").trim(),
        sort_no: (count.count || 0) + 1,
      }).select("id").single();
      if (inserted.error) return jsonError(inserted.error.message, 400);
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    if (action === "update_finding") {
      if (survey.status !== "mo") return jsonError("Gói đã gửi thì không sửa vấn đề.", 400);
      const title = String(body?.title || "").trim();
      if (!title) return jsonError("Nhập tên vấn đề kiểm tra.", 400);
      const areaId = String(body?.areaId || "").trim();
      if (areaId) {
        const area = await gate.supabase.from("survey_areas").select("id").eq("id", areaId).eq("survey_id", id).maybeSingle();
        if (area.error) return jsonError(area.error.message, 400);
        if (!area.data) return jsonError("Khu vực không thuộc gói này.", 400);
      }
      const updated = await gate.supabase
        .from("survey_findings")
        .update({
          title,
          detail: String(body?.detail || "").trim(),
          method_note: String(body?.method || "").trim(),
          ...(areaId ? { area_id: areaId } : {}),
        })
        .eq("id", String(body?.findingId || ""))
        .eq("survey_id", id)
        .select("id");
      if (updated.error) return jsonError(updated.error.message, 400);
      if (!updated.data?.length) return jsonError("Không có vấn đề này trong gói.", 404);
      return NextResponse.json({ ok: true });
    }
    if (action === "delete_finding") {
      if (survey.status !== "mo") return jsonError("Gói đã gửi thì không xóa vấn đề.", 400);
      const removed = await gate.supabase.from("survey_findings").delete().eq("id", String(body?.findingId || "")).eq("survey_id", id);
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ ok: true });
    }
    if (action === "submit") {
      const [findingRes, photoRes, areaRes] = await Promise.all([
        gate.supabase.from("survey_findings").select("id, title, area_id").eq("survey_id", id),
        gate.supabase.from("survey_photos").select("finding_id").eq("survey_id", id),
        gate.supabase.from("survey_areas").select("id, name").eq("survey_id", id),
      ]);
      if (findingRes.error) return jsonError(findingRes.error.message, 400);
      if (photoRes.error) return jsonError(photoRes.error.message, 400);
      if (areaRes.error) return jsonError(areaRes.error.message, 400);
      const counts = new Map<string, number>();
      for (const photo of (photoRes.data || []) as { finding_id: string | null }[]) {
        if (!photo.finding_id) continue;
        counts.set(photo.finding_id, (counts.get(photo.finding_id) || 0) + 1);
      }
      const areas = (areaRes.data || []) as Pick<SurveyAreaRow, "id" | "name">[];
      const areaNames = new Map(areas.map((area) => [area.id, area.name]));
      assertSurveySubmit({
        approach: survey.approach_note,
        areas: areas.map((area) => ({ name: area.name })),
        findings: ((findingRes.data || []) as Pick<SurveyFindingRow, "id" | "title" | "area_id">[]).map((finding) => ({
          title: finding.title,
          photoCount: counts.get(finding.id) || 0,
          areaName: finding.area_id ? areaNames.get(finding.area_id) || "" : "",
        })),
      });
      await callSurveyId(gate.supabase, "submit_survey", id);
      return NextResponse.json({ status: "da_gui" });
    }
    if (action === "forward") {
      if (!viewer.manager) return jsonError("Chỉ quản lý mới chuyển được cho người báo giá.", 403);
      assertSurveyForward(survey.status);
      await callSurveyId(gate.supabase, "forward_survey", id);
      return NextResponse.json({ status: "dang_bao_gia" });
    }
    if (action === "reject") {
      if (!viewer.manager) return jsonError("Chỉ quản lý mới hủy được báo giá.", 403);
      const note = String(body?.note || "");
      assertQuoteRejection(survey.status, note);
      await callSurvey(gate.supabase, "reject_customer_quote", { id, note } as Json);
      return NextResponse.json({ status: "khong_lam" });
    }
    if (action === "decline") {
      if (!viewer.manager) return jsonError("Chỉ quản lý mới kết luận không làm.", 403);
      if (survey.status !== "mo" && survey.status !== "da_gui") return jsonError("Đã chuyển báo giá thì phải ghi lý do để dừng.", 400);
      await callSurveyId(gate.supabase, "decline_survey", id);
      return NextResponse.json({ status: "khong_lam" });
    }
    if (action === "delete_photo") {
      if (survey.status !== "mo") return jsonError("Gói đã gửi thì không xóa ảnh.", 400);
      const photoId = String(body?.photoId || "");
      const photo = await gate.supabase.from("survey_photos").select("id, file_url").eq("id", photoId).eq("survey_id", id).maybeSingle();
      if (photo.error) return jsonError(photo.error.message, 400);
      if (!photo.data) return jsonError("Không có ảnh này trong gói.", 404);
      const key = storedKeyFromUrl(String((photo.data as { file_url?: string }).file_url || ""));
      if (key) {
        try {
          await removeStoredFile(key);
        } catch (err) {
          return jsonError(err instanceof Error ? err.message : "Không xóa được ảnh.", 400);
        }
      }
      const removed = await gate.supabase.from("survey_photos").delete().eq("id", photoId).eq("survey_id", id);
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ ok: true });
    }
    if (action === "quote" || action === "seed") {
      if (!viewer.canQuote) return jsonError("Chỉ người được phân quyền báo giá mới thấy và sửa giá.", 403);
      if (survey.status === "da_bao_gia" || survey.status === "trien_khai") return jsonError("Báo giá đã chốt thì không sửa khung giá.", 400);
      if (survey.status !== "dang_bao_gia") return jsonError("Gói này chưa được chuyển sang báo giá.", 400);
    }
    if (action === "quote") {
      const lines = (Array.isArray(body?.lines) ? body.lines : []).flatMap((line) => {
        const row = line as QuoteLineInput;
        const description = String(row.description || "").trim();
        const qtyText = String(row.qty ?? "").trim();
        const rateText = String(row.rate ?? "").trim();
        if (!description && !qtyText && !rateText) return [];
        const qty = parseQuantity(qtyText);
        const rate = rateText ? parseQuantity(rateText) : 0;
        if (!Number.isFinite(qty)) throw new Error("Khối lượng không hợp lệ.");
        if (!Number.isFinite(rate)) throw new Error("Đơn giá không hợp lệ.");
        return [{
          code: String(row.code || "").trim(),
          description,
          unit: String(row.unit || "").trim(),
          qty,
          rate,
          finding_id: String(row.findingId || "").trim(),
          amount: quoteLineAmount(qty, rate),
        }];
      });
      assertQuoteReady(lines, body?.finish === true);
      await callSurvey(gate.supabase, "save_customer_quote", {
        id,
        note: String(body?.note || ""),
        finish: body?.finish === true,
        lines,
      } as Json);
      return NextResponse.json({ ok: true });
    }
    if (action === "seed") {
      const findingRes = await gate.supabase.from("survey_findings").select("id, title").eq("survey_id", id).order("sort_no");
      if (findingRes.error) return jsonError(findingRes.error.message, 400);
      const source = (findingRes.data || []) as { id: string; title: string }[];
      if (!source.length) return jsonError("Chưa có vấn đề kiểm tra để đưa vào khung giá.", 400);
      const header = await gate.supabase.from("customer_quotes").select("id").eq("survey_id", id).maybeSingle();
      if (header.error) return jsonError(header.error.message, 400);
      const quoteId = (header.data as { id: string } | null)?.id;
      const lineRes = quoteId
        ? await gate.supabase.from("customer_quote_lines").select("code, description, unit, qty, rate, finding_id").eq("quote_id", quoteId).order("sort_no")
        : { data: [], error: null };
      if (lineRes.error) return jsonError(lineRes.error.message, 400);
      const existing = ((lineRes.data || []) as Pick<CustomerQuoteLineRow, "code" | "description" | "unit" | "qty" | "rate" | "finding_id">[]).map((line) => ({
        findingId: line.finding_id || "",
        code: line.code,
        description: line.description,
        unit: line.unit,
        qty: Number(line.qty),
        rate: Number(line.rate),
      }));
      const lines = quoteLinesFromFindings(source, existing).map((line) => ({
        ...line,
        finding_id: line.findingId,
        amount: quoteLineAmount(Number(line.qty), Number(line.rate)),
      }));
      assertQuoteReady(lines);
      await callSurvey(gate.supabase, "save_customer_quote", { id, finish: false, lines } as Json);
      return NextResponse.json({ ok: true });
    }
    if (action === "deploy") {
      if (!viewer.manager) return jsonError("Chỉ quản lý mới triển khai dự án.", 403);
      const projectCode = String(body?.projectCode || "").trim();
      const expectedStart = String(body?.expectedStart || "").trim();
      const expectedEnd = String(body?.expectedEnd || "").trim();
      const engineers = Array.isArray(body?.engineers) ? body.engineers.map((item) => String(item)).filter(Boolean) : [];
      const linked = await gate.supabase.from("surveys").select("project_id").eq("id", id).maybeSingle();
      let deployCode = projectCode;
      if (!deployCode && linked.data && (linked.data as { project_id?: string | null }).project_id) {
        const current = await gate.supabase.from("projects").select("code").eq("id", (linked.data as { project_id: string }).project_id).maybeSingle();
        deployCode = String((current.data as { code?: string } | null)?.code || "");
      }
      assertSurveyDeploy(survey.status, deployCode, engineers.length);
      if (expectedStart && !isCalendarDay(expectedStart)) return jsonError("Ngày bắt đầu không hợp lệ.", 400);
      if (expectedEnd && !isCalendarDay(expectedEnd)) return jsonError("Ngày kết thúc không hợp lệ.", 400);
      if (expectedStart && expectedEnd && expectedEnd < expectedStart) return jsonError("Ngày kết thúc không trước ngày bắt đầu.", 400);
      const saved = await callSurvey(gate.supabase, "deploy_survey", {
        id,
        project_code: deployCode,
        engineers,
        expected_start: expectedStart,
        expected_end: expectedEnd,
      } as Json);
      try {
        await copyQuoteToBoq(gate.supabase, id);
      } catch (err) {
        return jsonError(err instanceof Error ? `Đã triển khai, nhưng chưa chép được khối lượng sang dự toán: ${err.message}` : "Đã triển khai, nhưng chưa chép được khối lượng sang dự toán.", 400);
      }
      return NextResponse.json(saved);
    }
    return jsonError("Không rõ việc cần làm.", 400);
  } catch (err) {
    return surveyFailure(err instanceof Error ? err.message : "Không thực hiện được.");
  }
}
