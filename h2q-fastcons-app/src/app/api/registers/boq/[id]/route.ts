import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { assertBoqMove, sheetsLocked } from "@/lib/construction/rules";
import { officeWrite } from "@/lib/data/registers";
import type { BoqHeaderRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

const STATUSES = ["Draft", "Submitted", "Approved", "Superseded"];

export async function PATCH(request: Request, { params }: Params) {
  const gate = await officeWrite();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { status?: string; item_id?: string } | null;
  if (body?.item_id) {
    const headerNow = await gate.supabase.from("boq_headers").select("status, project_id").eq("id", id).maybeSingle();
    if (headerNow.error) return jsonError(headerNow.error.message, 400);
    const headerRow = headerNow.data as { status?: string; project_id?: string } | null;
    const headerStatus = headerRow?.status;
    if (headerRow?.project_id) {
      const state = await gate.supabase.from("projects").select("status, gate").eq("id", headerRow.project_id).maybeSingle();
      const sheet = (state.data || {}) as { status?: string; gate?: string };
      if (sheetsLocked(sheet.status, sheet.gate)) return jsonError("Công trình đã chạy, không sửa dự toán.", 400);
    }
    if (headerStatus !== "Draft" && headerStatus !== "Submitted") {
      return jsonError("Dự toán đã chốt thì không gán thêm đầu việc.", 400);
    }
    const item = await gate.supabase.from("boq_items").select("id, project_id").eq("id", body.item_id).maybeSingle();
    if (item.error) return jsonError(item.error.message, 400);
    const itemRow = item.data as { id: string; project_id: string } | null;
    if (!itemRow) return jsonError("Không tìm thấy đầu việc.", 404);
    if (headerRow?.project_id && itemRow.project_id !== headerRow.project_id) return jsonError("Đầu việc không thuộc công trình này.", 400);
    const linked = await gate.supabase.from("boq_items").update({ boq_id: id }).eq("id", body.item_id).eq("project_id", itemRow.project_id);
    if (linked.error) return jsonError(linked.error.message, 400);
    return NextResponse.json({ id, item_id: body.item_id });
  }
  const status = String(body?.status || "");
  if (!STATUSES.includes(status)) return jsonError("Trạng thái dự toán không hợp lệ.", 400);
  const current = await gate.supabase.from("boq_headers").select("id, project_id, status").eq("id", id).maybeSingle();
  if (current.error) return jsonError(current.error.message, 400);
  const header = current.data as Pick<BoqHeaderRow, "id" | "project_id" | "status"> | null;
  if (!header) return jsonError("Không tìm thấy dự toán.", 404);
  const state = await gate.supabase.from("projects").select("status, gate").eq("id", header.project_id).maybeSingle();
  const sheet = (state.data || {}) as { status?: string; gate?: string };
  if (sheetsLocked(sheet.status, sheet.gate)) return jsonError("Công trình đã chạy, không sửa dự toán.", 400);
  const counted = await gate.supabase.from("boq_items").select("id").eq("boq_id", id);
  if (counted.error) return jsonError(counted.error.message, 400);
  try {
    assertBoqMove(header.status, status, (counted.data || []).length);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không chuyển được trạng thái dự toán.", 400);
  }
  if (status === "Approved") {
    await gate.supabase
      .from("boq_headers")
      .update({ status: "Superseded" })
      .eq("project_id", header.project_id)
      .eq("status", "Approved")
      .neq("id", id);
  }
  const updated = await gate.supabase.from("boq_headers").update({ status }).eq("id", id);
  if (updated.error) return jsonError(updated.error.message, 400);
  return NextResponse.json({ id, status });
}
