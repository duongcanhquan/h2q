import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { callSurvey, surveyFailure, surveyViewer } from "@/lib/data/surveys";
import type { Json, SurveyRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function GET() {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const viewer = await surveyViewer(gate.supabase, gate.user.id);
    const [rows, staff] = await Promise.all([
      gate.supabase.from("surveys").select("id, code, title, client_name, address, status, created_at").order("created_at", { ascending: false }),
      viewer.manager ? gate.supabase.rpc("list_survey_staff") : Promise.resolve({ data: [], error: null }),
    ]);
    if (rows.error) return jsonError(rows.error.message, 400);
    if (staff.error) return jsonError(staff.error.message, 400);
    const surveys = ((rows.data || []) as Pick<SurveyRow, "id" | "code" | "title" | "client_name" | "address" | "status" | "created_at">[]).map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      clientName: row.client_name,
      address: row.address,
      status: row.status,
      createdAt: row.created_at,
    }));
    return NextResponse.json({ surveys, viewer, staff: staff.data || [] });
  } catch (err) {
    return surveyFailure(err instanceof Error ? err.message : "Không tải được gói khảo sát.");
  }
}

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as {
    title?: unknown;
    clientName?: unknown;
    address?: unknown;
    assignees?: unknown;
  } | null;
  const title = String(body?.title || "").trim();
  const clientName = String(body?.clientName || "").trim();
  if (!title || !clientName) return jsonError("Nhập tên gói và tên khách hàng.", 400);
  const assignees = Array.isArray(body?.assignees) ? body.assignees.map((id) => String(id)) : [];
  try {
    const viewer = await surveyViewer(gate.supabase, gate.user.id);
    if (!viewer.manager) return jsonError("Chỉ quản lý mới mở được gói khảo sát.", 403);
    const saved = await callSurvey(gate.supabase, "open_survey", {
      title,
      client_name: clientName,
      address: String(body?.address || "").trim(),
      assignees,
    } as Json);
    return NextResponse.json(saved);
  } catch (err) {
    return surveyFailure(err instanceof Error ? err.message : "Không mở được gói khảo sát.");
  }
}
