import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireDuty } from "@/lib/data/people";
import { safeHttpUrl } from "@/lib/storage/href";
import { assertLetterDue, isCalendarDay, letterIsOverdue, letterLabel, letterYear, todayInHoChiMinh } from "@/lib/construction/rules";
import type { Json, LetterRow, ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const direction = url.searchParams.get("direction") === "di" ? "di" : "den";
  const year = Number(url.searchParams.get("year") || "");
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return jsonError("Chọn năm sổ.", 400);
  const found = await gate.supabase
    .from("letters")
    .select("*")
    .eq("direction", direction)
    .eq("book_year", year)
    .order("seq");
  if (found.error) return jsonError(found.error.message, 400);
  const today = todayInHoChiMinh();
  const rows = ((found.data || []) as LetterRow[]).map((row) => ({
    id: row.id,
    seq: row.seq,
    label: letterLabel(direction, row.seq, row.symbol),
    symbol: row.symbol,
    arrivedOn: row.arrived_on,
    issuedOn: row.issued_on,
    documentOn: row.document_on,
    sender: row.sender,
    recipient: row.recipient,
    signer: row.signer,
    summary: row.summary,
    copyCount: row.copy_count,
    sentOn: row.sent_on,
    note: row.note,
    fileUrl: safeHttpUrl(row.file_url) || (String(row.file_url || "").startsWith("/api/files?") ? String(row.file_url) : ""),
    status: row.status,
    dueOn: row.due_on,
    assignee: row.assignee,
    overdue: letterIsOverdue({ direction: row.direction, status: row.status, dueOn: row.due_on }, today),
  }));
  return NextResponse.json({ direction, year, rows });
}

export async function POST(request: Request) {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.action === "progress") {
    const saved = await gate.supabase.rpc("set_letter_progress", {
      p_body: {
        id: String(body.id || ""),
        status: String(body.status || ""),
        assignee: String(body.assignee || ""),
        due_on: String(body.dueOn || ""),
      } as Json,
    });
    if (saved.error) return jsonError(saved.error.message, 400);
    return NextResponse.json({ id: saved.data });
  }
  const direction = body?.direction === "di" ? "di" : body?.direction === "den" ? "den" : "";
  if (!direction) return jsonError("Chọn văn bản đến hoặc đi.", 400);
  const on = String(body?.on || "");
  const documentOn = String(body?.documentOn || "");
  if (!isCalendarDay(on) || (direction === "den" && !isCalendarDay(documentOn))) return jsonError("Ngày không hợp lệ.", 400);
  const sentOn = String(body?.sentOn || "");
  if (sentOn && !isCalendarDay(sentOn)) return jsonError("Ngày không hợp lệ.", 400);
  const summary = String(body?.summary || "").trim();
  if (!summary) return jsonError("Nhập trích yếu.", 400);
  const symbol = String(body?.symbol || "").trim();
  const sender = String(body?.sender || "").trim();
  const recipient = String(body?.recipient || "").trim();
  const signer = String(body?.signer || "").trim();
  const copies = Math.round(Number(body?.copyCount ?? 1));
  const dueOn = String(body?.dueOn || "");
  if (direction === "den") {
    if (!sender) return jsonError("Nhập nơi gửi.", 400);
    if (!recipient) return jsonError("Nhập người nhận.", 400);
    if (dueOn) {
      try {
        assertLetterDue(on, dueOn);
      } catch (err) {
        return jsonError(err instanceof Error ? err.message : "Hạn xử lý không trước ngày đến.", 400);
      }
    }
  } else {
    if (!symbol) return jsonError("Nhập ký hiệu.", 400);
    if (!signer) return jsonError("Nhập người ký.", 400);
    if (!recipient) return jsonError("Nhập nơi nhận.", 400);
    if (!Number.isInteger(copies) || copies < 1) return jsonError("Số bản ít nhất là 1.", 400);
  }

  let projectId = "";
  const projectCode = String(body?.projectCode || "").trim();
  if (projectCode) {
    const project = await gate.supabase.from("projects").select("id").eq("code", projectCode).maybeSingle();
    if (project.error) return jsonError(project.error.message, 400);
    if (!project.data) return jsonError("Không tìm thấy công trình.", 404);
    projectId = (project.data as Pick<ProjectRecord, "id">).id;
  }

  const saved = await gate.supabase.rpc("register_letter", {
    p_body: {
      direction,
      on,
      document_on: direction === "den" ? documentOn : on,
      symbol,
      sender,
      recipient,
      signer,
      summary,
      copy_count: copies,
      sent_on: sentOn,
      note: String(body?.note || "").trim(),
      file_url: safeHttpUrl(body?.fileUrl) || (String(body?.fileUrl || "").startsWith("/api/files?") ? String(body?.fileUrl).trim() : ""),
      project_id: projectId,
    } as Json,
  });
  if (saved.error) return jsonError(saved.error.message, 400);
  const data = (saved.data || {}) as { id?: string; seq?: number; symbol?: string };
  const replyTo = String(body?.replyTo || "");
  if (data.id && (dueOn || String(body?.assignee || "").trim() || replyTo)) {
    const followed = await gate.supabase.from("letters").update({
      due_on: dueOn || null,
      assignee: String(body?.assignee || "").trim(),
      reply_to: replyTo || null,
    }).eq("id", data.id);
    if (followed.error) return jsonError(followed.error.message, 400);
  }
  if (replyTo) {
    const closed = await gate.supabase.rpc("set_letter_progress", {
      p_body: { id: replyTo, status: "da_xong", assignee: "", due_on: "" } as Json,
    });
    if (closed.error) return jsonError(closed.error.message, 400);
  }
  return NextResponse.json({
    id: data.id,
    seq: data.seq,
    label: letterLabel(direction, Number(data.seq), String(data.symbol || symbol)),
    year: letterYear(on),
  });
}
