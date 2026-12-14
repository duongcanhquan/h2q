import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireDuty } from "@/lib/data/people";
import type { PaymentCertificateRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const gate = await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;
  const id = decodeURIComponent((await params).id);
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action === "submit" ? "submit" : body?.action === "confirm" ? "confirm" : body?.action === "return" ? "return" : body?.action === "cancel" ? "cancel" : "";
  if (!action) return jsonError("Thiếu thao tác trình hoặc xác nhận.", 400);
  if (action === "return" && !String((body as { reason?: string } | null)?.reason || "").trim()) {
    return jsonError("Trả hồ sơ phải có lý do.", 400);
  }

  const found = await gate.supabase.from("payment_certificates").select("id, status").eq("id", id).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  if (!found.data) return jsonError("Không tìm thấy hồ sơ thanh toán.", 404);
  const certificate = found.data as Pick<PaymentCertificateRow, "id" | "status">;

  const lines = await gate.supabase
    .from("payment_lines")
    .select("id", { count: "exact", head: true })
    .eq("certificate_id", id);
  if (lines.error) return jsonError(lines.error.message, 400);
  if (!lines.count) return jsonError("Hồ sơ chưa có dòng.", 400);

  if (action === "cancel") {
    if (certificate.status !== "draft") return jsonError("Chỉ hủy hồ sơ nháp.", 400);
    const removed = await gate.supabase.from("payment_lines").delete().eq("certificate_id", id);
    if (removed.error) return jsonError(removed.error.message, 400);
    const cancelled = await gate.supabase.from("payment_certificates").update({ status: "cancelled" }).eq("id", id);
    if (cancelled.error) return jsonError(cancelled.error.message, 400);
    return NextResponse.json({ id, status: "cancelled" });
  }
  const next =
    action === "submit" && certificate.status === "draft"
      ? "submitted"
      : action === "confirm" && (certificate.status === "draft" || certificate.status === "submitted")
        ? "confirmed"
        : action === "return" && certificate.status === "submitted"
          ? "draft"
          : "";
  if (!next) {
    return jsonError(
      action === "submit" ? "Hồ sơ không ở trạng thái để trình." : "Hồ sơ không ở trạng thái để xác nhận.",
      400,
    );
  }

  const updated = await gate.supabase
    .from("payment_certificates")
    .update(action === "return" ? { status: next, return_reason: String((body as { reason?: string }).reason || "").trim() } : { status: next })
    .eq("id", id)
    .select("id, status")
    .single();
  if (updated.error) return jsonError(updated.error.message, 400);
  return NextResponse.json({ id, status: next });
}
