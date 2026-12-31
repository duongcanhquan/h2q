import { NextResponse } from "next/server";
import { jsonError, type Db } from "@/lib/data/field";
import { assignedIds, requireAdmin, requireDuty } from "@/lib/data/people";
import { childrenToAttach } from "@/lib/construction/schedule-gantt";
import type { ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function projectId(supabase: Db, code: string) {
  const { data, error } = await supabase.from("projects").select("id").eq("code", code).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Pick<ProjectRecord, "id"> | null)?.id || null;
}

export async function POST(request: Request, { params }: Params) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const gate = body?.kind === "task" ? await requireDuty("quan_ly") : await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  try {
    const id = await projectId(gate.supabase, code);
    if (!id) return jsonError("Không tìm thấy công trình.", 404);
    const scope = await assignedIds(gate.supabase, gate.user.id);
    if (scope && !scope.has(id)) return jsonError("Bạn không được thêm hạng mục công trình này.", 403);
    if (body?.kind === "task") {
      const taskCode = String(body.code || "").trim();
      const subject = String(body.subject || "").trim();
      if (!taskCode || !subject) return jsonError("Nhập mã và tên hạng mục.", 400);
      const parentId = String(body.parentId || "").trim();
      let parentCode = "";
      if (parentId) {
        const parent = await gate.supabase.from("tasks").select("id, code").eq("id", parentId).eq("project_id", id).maybeSingle();
        if (parent.error) return jsonError(parent.error.message, 400);
        if (!parent.data) return jsonError("Không tìm thấy hạng mục cha.", 404);
        parentCode = String((parent.data as { code: string }).code || "");
      }
      const inserted = await gate.supabase.from("tasks").insert({
        project_id: id,
        code: taskCode,
        subject,
        status: "Open",
        parent_id: parentId || null,
      }).select("id").single();
      if (inserted.error) {
        if (/row-level security|policy/i.test(inserted.error.message)) {
          return jsonError("Chưa chạy file SQL ngày công trường trên Supabase.", 400);
        }
        return jsonError(inserted.error.message.includes("duplicate") ? "Mã hạng mục đã có." : inserted.error.message, 400);
      }
      if (parentId) {
        const grouped = await gate.supabase.from("tasks").update({ is_group: true }).eq("id", parentId).eq("project_id", id);
        if (grouped.error) return jsonError(grouped.error.message, 400);
        if (parentCode) {
          const siblings = await gate.supabase.from("tasks").select("id, code, subject, parent_id, is_group, planned_start, planned_end, actual_start, actual_end, delay_reason, recovery_note").eq("project_id", id);
          if (siblings.error) return jsonError(siblings.error.message, 400);
          const mapped = ((siblings.data || []) as { id: string; code: string; subject: string; parent_id: string | null; is_group: boolean | null; planned_start: string | null; planned_end: string | null; actual_start: string | null; actual_end: string | null; delay_reason: string | null; recovery_note: string | null }[]).map((row) => ({
            id: row.id,
            code: row.code,
            subject: row.subject,
            parentId: row.parent_id,
            isGroup: Boolean(row.is_group),
            plannedStart: row.planned_start,
            plannedEnd: row.planned_end,
            actualStart: row.actual_start,
            actualEnd: row.actual_end,
            delayReason: row.delay_reason,
            recoveryNote: row.recovery_note,
          }));
          for (const row of childrenToAttach(parentId, mapped)) {
            const linked = await gate.supabase.from("tasks").update({ parent_id: parentId }).eq("id", row.id).eq("project_id", id);
            if (linked.error) return jsonError(linked.error.message, 400);
          }
        }
      }
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    if (body?.kind === "boq") {
      const itemCode = String(body.code || "").trim();
      const description = String(body.description || "").trim();
      if (!itemCode || !description) return jsonError("Nhập mã và tên công việc.", 400);
      const inserted = await gate.supabase.from("boq_items").insert({
        project_id: id,
        task_id: body.task_id ? String(body.task_id) : null,
        code: itemCode,
        description,
        unit: String(body.unit || "").trim() || null,
        planned_qty: num(body.planned_qty),
        rate: num(body.rate),
      }).select("id").single();
      if (inserted.error) {
        return jsonError(inserted.error.message.includes("duplicate") ? "Mã công việc đã có." : inserted.error.message, 400);
      }
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    return jsonError("Loại danh mục không hợp lệ.", 400);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được.", 400);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const itemId = String(body?.id || "");
  if (!itemId) return jsonError("Thiếu mã dòng.", 400);
  try {
    const id = await projectId(gate.supabase, code);
    if (!id) return jsonError("Không tìm thấy công trình.", 404);
    if (body?.kind === "task") {
      const updated = await gate.supabase.from("tasks").update({
        code: String(body.code || "").trim(),
        subject: String(body.subject || "").trim(),
        status: String(body.status || "Open"),
      }).eq("id", itemId).eq("project_id", id);
      if (updated.error) return jsonError(updated.error.message, 400);
      return NextResponse.json({ id: itemId });
    }
    if (body?.kind === "boq") {
      const updated = await gate.supabase.from("boq_items").update({
        task_id: body.task_id ? String(body.task_id) : null,
        code: String(body.code || "").trim(),
        description: String(body.description || "").trim(),
        unit: String(body.unit || "").trim() || null,
        planned_qty: num(body.planned_qty),
        rate: num(body.rate),
      }).eq("id", itemId).eq("project_id", id);
      if (updated.error) return jsonError(updated.error.message, 400);
      return NextResponse.json({ id: itemId });
    }
    return jsonError("Loại danh mục không hợp lệ.", 400);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được.", 400);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const gate = kind === "task" ? await requireDuty("quan_ly") : await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const itemId = url.searchParams.get("id") || "";
  if (!itemId) return jsonError("Thiếu mã dòng.", 400);
  try {
    const id = await projectId(gate.supabase, code);
    if (!id) return jsonError("Không tìm thấy công trình.", 404);
    const table = kind === "task" ? "tasks" : kind === "boq" ? "boq_items" : null;
    if (!table) return jsonError("Loại danh mục không hợp lệ.", 400);
    let parentId = "";
    if (kind === "task") {
      const current = await gate.supabase.from("tasks").select("parent_id").eq("id", itemId).eq("project_id", id).maybeSingle();
      if (current.error) return jsonError(current.error.message, 400);
      parentId = String((current.data as { parent_id?: string | null } | null)?.parent_id || "");
    }
    const removed = await gate.supabase.from(table).delete().eq("id", itemId).eq("project_id", id);
    if (removed.error) return jsonError(removed.error.message, 400);
    if (parentId) {
      const left = await gate.supabase.from("tasks").select("id").eq("project_id", id).eq("parent_id", parentId).limit(1);
      if (left.error) return jsonError(left.error.message, 400);
      if (!(left.data || []).length) {
        const opened = await gate.supabase.from("tasks").update({ is_group: false }).eq("id", parentId).eq("project_id", id);
        if (opened.error) return jsonError(opened.error.message, 400);
      }
    }
    return NextResponse.json({ id: itemId });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không xóa được.", 400);
  }
}
