import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { jsonError, requireUser } from "@/lib/data/field";
import { surveyViewer } from "@/lib/data/surveys";
import type { CustomerQuoteLineRow, CustomerQuoteRow, SurveyAreaRow, SurveyFindingRow, SurveyRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const id = decodeURIComponent((await params).id);
  const viewer = await surveyViewer(gate.supabase, gate.user.id);
  if (!viewer.canQuote) return jsonError("Chỉ người được phân quyền báo giá mới xuất được bảng giá.", 403);
  const found = await gate.supabase.from("surveys").select("code, title, client_name").eq("id", id).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  const survey = found.data as Pick<SurveyRow, "code" | "title" | "client_name"> | null;
  if (!survey) return jsonError("Không có gói khảo sát.", 404);
  const header = await gate.supabase.from("customer_quotes").select("id, note").eq("survey_id", id).maybeSingle();
  if (header.error) return jsonError(header.error.message, 400);
  const quote = header.data as Pick<CustomerQuoteRow, "id" | "note"> | null;
  const [lines, findings, areas] = await Promise.all([
    quote
      ? gate.supabase.from("customer_quote_lines").select("code, description, unit, qty, rate, amount, sort_no, finding_id").eq("quote_id", quote.id).order("sort_no")
      : Promise.resolve({ data: [], error: null }),
    gate.supabase.from("survey_findings").select("id, title, area_id").eq("survey_id", id),
    gate.supabase.from("survey_areas").select("id, name").eq("survey_id", id),
  ]);
  if (lines.error) return jsonError(lines.error.message, 400);
  if (!lines.data?.length) return jsonError("Khung báo giá chưa có hạng mục.", 400);
  if (findings.error) return jsonError(findings.error.message, 400);
  if (areas.error) return jsonError(areas.error.message, 400);
  const areaNames = new Map(((areas.data || []) as Pick<SurveyAreaRow, "id" | "name">[]).map((area) => [area.id, area.name]));
  const findingAreas = new Map(((findings.data || []) as Pick<SurveyFindingRow, "id" | "title" | "area_id">[]).map((finding) => [finding.id, { title: finding.title, area: finding.area_id ? areaNames.get(finding.area_id) || "" : "" }]));
  const rows = ((lines.data || []) as Pick<CustomerQuoteLineRow, "code" | "description" | "unit" | "qty" | "rate" | "amount" | "finding_id">[]).map((line, index) => ({
    STT: index + 1,
    Mã: line.code,
    "Khu vực": line.finding_id ? findingAreas.get(line.finding_id)?.area || "" : "",
    "Vấn đề kiểm tra": line.finding_id ? findingAreas.get(line.finding_id)?.title || "" : "",
    "Hạng mục": line.description,
    "Đơn vị": line.unit,
    "Khối lượng": Number(line.qty),
    "Đơn giá": Number(line.rate),
    "Thành tiền": Number(line.amount),
  }));
  const total = rows.reduce((sum, row) => sum + row["Thành tiền"], 0);
  rows.push({ STT: 0, Mã: "", "Khu vực": "", "Vấn đề kiểm tra": "", "Hạng mục": "Tổng cộng", "Đơn vị": "", "Khối lượng": 0, "Đơn giá": 0, "Thành tiền": total });
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(book, sheet, "Bao gia");
  const cover = XLSX.utils.json_to_sheet([{ Gói: survey.code, "Tên gói": survey.title, "Khách hàng": survey.client_name, "Ghi chú": quote?.note || "" }]);
  XLSX.utils.book_append_sheet(book, cover, "Goi");
  const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${survey.code}.xlsx"`,
    },
  });
}
