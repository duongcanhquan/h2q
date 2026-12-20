import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { boqRowsFromSheet } from "@/lib/construction/rules";
import { jsonError, requireUser } from "@/lib/data/field";
import { requireAdmin } from "@/lib/data/people";
import { ratesVisible } from "@/lib/data/site-access";
import type { ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

async function projectId(supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>, code: string) {
  const found = await supabase.from("projects").select("id, code").eq("code", code).maybeSingle();
  if (found.error) throw new Error(found.error.message);
  return found.data as Pick<ProjectRecord, "id" | "code"> | null;
}

function workbookResponse(rows: Record<string, unknown>[], filename: string) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Du toan");
  const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  try {
    const project = await projectId(gate.supabase, code);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    if (!(await ratesVisible(gate.supabase, gate.user.id))) return jsonError("Đơn giá chỉ người được phân quyền báo giá mới xem.", 403);
    const items = await gate.supabase
      .from("boq_items")
      .select("code, description, unit, planned_qty, rate")
      .eq("project_id", project.id)
      .order("code");
    if (items.error) return jsonError(items.error.message, 400);
    const rows = ((items.data || []) as { code: string; description: string; unit: string | null; planned_qty: number; rate: number }[]).map((row) => ({
      code: row.code,
      description: row.description,
      unit: row.unit || "",
      planned_qty: Number(row.planned_qty),
      rate: Number(row.rate),
    }));
    return workbookResponse(rows.length ? rows : [{ code: "", description: "", unit: "", planned_qty: "", rate: "" }], `${project.code}-du-toan.xlsx`);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không xuất được file.", 400);
  }
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return jsonError("Chọn file Excel.", 400);
  try {
    const project = await projectId(gate.supabase, code);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const book = XLSX.read(Buffer.from(await file.arrayBuffer()), { type: "buffer" });
    const sheet = book.Sheets[book.SheetNames[0]];
    if (!sheet) return jsonError("File không có trang tính.", 400);
    const rows = boqRowsFromSheet(XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" }));
    if (!rows.length) return jsonError("File không có dòng công việc.", 400);
    const saved = await gate.supabase.from("boq_items").upsert(
      rows.map((row) => ({
        project_id: project.id,
        code: row.code,
        description: row.description || row.code,
        unit: row.unit,
        planned_qty: row.planned_qty,
        rate: row.rate,
      })),
      { onConflict: "project_id,code" },
    );
    if (saved.error) return jsonError(saved.error.message, 400);
    return NextResponse.json({ count: rows.length });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không nhập được file.", 400);
  }
}
