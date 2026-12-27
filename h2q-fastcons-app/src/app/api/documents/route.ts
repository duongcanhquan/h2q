import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { assignedIds, loadAccess, requireAdmin, requireAnyDuty, requireDuty, seesProject } from "@/lib/data/people";
import { projectByCode } from "@/lib/data/registers";
import { fileFolder, removeStoredFile, storedKeyFromUrl, storeFile } from "@/lib/storage/files";
import { MEDIA_BYTES, uploadKind } from "@/lib/media/kinds";

export const runtime = "nodejs";

const KINDS = ["vat_lieu", "cong_nhan", "cong_trinh", "tien_do", "hoa_don", "tep", "hien_trang"] as const;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const project = url.searchParams.get("project");
  const gate = project ? await requireUser() : await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const kind = url.searchParams.get("kind");
  let query = gate.supabase.from("documents").select("*").order("taken_on", { ascending: false }).limit(100);
  if (kind) query = query.eq("kind", kind);
  let quoteRead = false;
  if (project) {
    let found = await projectByCode(gate.supabase, project, gate.user.id);
    if (!found) {
      const access = await loadAccess(gate.supabase, gate.user.id);
      const canQuote = access.role === "superadmin" || access.duties.includes("bao_gia") || access.duties.includes("quan_ly");
      if (canQuote) {
        const byCode = await gate.supabase.from("projects").select("id, code, name, status, gate").eq("code", project).maybeSingle();
        const linked = byCode.data
          ? await gate.supabase.from("surveys").select("id, status").eq("project_id", (byCode.data as { id: string }).id).in("status", ["dang_bao_gia", "da_bao_gia", "trien_khai"]).limit(1)
          : { data: [], error: null };
        if (!byCode.error && byCode.data && !linked.error && (linked.data || []).length) {
          found = byCode.data as { id: string; code: string; name: string; status: string; gate?: string | null };
          quoteRead = true;
        }
      }
    }
    if (!found) return NextResponse.json({ rows: [] });
    query = query.eq("project_id", found.id);
    if (quoteRead) query = query.eq("kind", "tep");
  }
  const { data, error } = await query;
  if (error) return jsonError(error.message, 400);
  const scope = quoteRead ? null : await assignedIds(gate.supabase, gate.user.id);
  const rows = ((data || []) as { project_id?: string | null; kind?: string | null }[])
    .filter((row) => seesProject(scope, row.project_id))
    .filter((row) => !quoteRead || row.kind === "tep");
  return NextResponse.json({ rows });
}

export async function DELETE(request: Request) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!id) return jsonError("Thiếu tài liệu.", 400);
  type StoredDoc = { storage_key?: string | null; file_url?: string | null };
  let row: StoredDoc | null = null;
  const found = await gate.supabase.from("documents").select("id, storage_key, file_url").eq("id", id).maybeSingle();
  if (found.error && /column|schema cache/i.test(found.error.message)) {
    const plain = await gate.supabase.from("documents").select("id, file_url").eq("id", id).maybeSingle();
    if (plain.error) return jsonError(plain.error.message, 400);
    row = plain.data as StoredDoc | null;
  } else if (found.error) {
    return jsonError(found.error.message, 400);
  } else {
    row = found.data as StoredDoc | null;
  }
  const key = String(row?.storage_key || "") || storedKeyFromUrl(String(row?.file_url || ""));
  if (key) {
    try {
      await removeStoredFile(key);
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Không xóa được tệp.", 400);
    }
  }
  const removed = await gate.supabase.from("documents").delete().eq("id", id);
  if (removed.error) return jsonError(removed.error.message, 400);
  return NextResponse.json({ id });
}

export async function POST(request: Request) {
  const gate = await requireAnyDuty(["quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") || "");
  const title = String(form.get("title") || "").trim();
  if (!(file instanceof File) || file.size <= 0) return jsonError("Chưa chọn tệp.", 400);
  const fileKind = uploadKind(file.name, file.type || "");
  if (!fileKind) return jsonError("Chỉ nhận ảnh, video, PDF hoặc Excel.", 400);
  if (file.size > MEDIA_BYTES) return jsonError(fileKind === "video" || fileKind === "image" ? "Tệp sau khi nén vẫn lớn hơn 15 MB." : "Tệp lớn hơn 15 MB.", 400);
  if (!KINDS.includes(kind as (typeof KINDS)[number]) || !title) {
    return jsonError("Chọn loại hồ sơ và nhập tiêu đề.", 400);
  }
  try {
    const projectCode = String(form.get("project_code") || "");
    const project = projectCode ? await projectByCode(gate.supabase, projectCode, gate.user.id) : null;
    if (projectCode && !project) return jsonError("Không tìm thấy công trình.", 404);
    if (!project && kind !== "tep") return jsonError("Chọn công trình trước khi thêm tài liệu.", 400);
    const taskId = String(form.get("task_id") || "");
    if (taskId) {
      if (!project) return jsonError("Chọn công trình trước khi chọn hạng mục.", 400);
      const task = await gate.supabase.from("tasks").select("id").eq("id", taskId).eq("project_id", project.id).maybeSingle();
      if (task.error) return jsonError(task.error.message, 400);
      if (!task.data) return jsonError("Hạng mục không thuộc công trình này.", 400);
    }
    const folder = kind === "vat_lieu" ? "vat-lieu" : kind === "cong_nhan" ? "cong-nhan" : kind === "tien_do" ? "tien-do" : kind === "hoa_don" ? "hoa-don" : kind === "cong_trinh" ? "cong-trinh" : kind === "hien_trang" ? "hien-truong" : "tep";
    const stored = await storeFile(fileFolder(folder), file.name, new Uint8Array(await file.arrayBuffer()), file.type || "application/octet-stream");
    const row = {
      project_id: project?.id || null,
      task_id: String(form.get("task_id") || "") || null,
      worker_id: String(form.get("worker_id") || "") || null,
      material_price_id: String(form.get("material_price_id") || "") || null,
      equipment_id: String(form.get("equipment_id") || "") || null,
      kind,
      title,
      file_url: stored.url,
      storage_key: stored.key,
      note: String(form.get("note") || "").trim() || null,
      taken_on: String(form.get("taken_on") || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
      created_by: gate.user.id,
    };
    let inserted = await gate.supabase.from("documents").insert(row).select("id, file_url, storage_key").single();
    if (inserted.error && /schema cache|column/i.test(inserted.error.message)) {
      const { worker_id: _worker, material_price_id: _material, equipment_id: _equipment, created_by: _by, ...plain } = row;
      inserted = await gate.supabase.from("documents").insert(plain).select("id, file_url, storage_key").single();
    }
    if (inserted.error) return jsonError(inserted.error.message, 400);
    return NextResponse.json({ ...inserted.data, store: stored.store });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được hồ sơ.", 400);
  }
}
