import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { asCover, asIndirect, asQuoteLines } from "@/lib/construction/client-quote";
import { isSectionCode } from "@/lib/construction/estimate-templates";
import { sheetsLocked, sharedWorkNames } from "@/lib/construction/rules";
import { buildClientQuoteBook } from "@/lib/construction/client-quote-sheet";
import { jsonError } from "@/lib/data/field";
import { requireAdmin, requireAnyDuty } from "@/lib/data/people";
import type { ClientQuoteRow, Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const gate = await requireAnyDuty(["bao_gia"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;
  const found = await gate.supabase.from("client_quotes").select("*").eq("id", id).maybeSingle();
  if (found.error) {
    return jsonError(/schema cache|does not exist|relation/i.test(found.error.message) ? "Chưa chạy file SQL báo giá khách trên Supabase." : found.error.message, 400);
  }
  const row = found.data as ClientQuoteRow | null;
  if (!row) return jsonError("Không tìm thấy báo giá.", 404);
  const cover = asCover(row.cover);
  const indirect = asIndirect(row.indirect);
  const lines = asQuoteLines(row.lines);
  const state = await gate.supabase.from("projects").select("status, gate").eq("id", row.project_id).maybeSingle();
  const sheet = (state.data || {}) as { status?: string; gate?: string };
  const estimate = await gate.supabase.from("boq_items").select("code, description").eq("project_id", row.project_id);
  const estimateNames = ((estimate.data || []) as { code: string; description: string }[])
    .filter((line) => line.description && !isSectionCode(line.code || ""))
    .map((line) => line.description);
  const same = sharedWorkNames(lines.filter((line) => line.kind === "item").map((line) => line.description), estimateNames);
  if (new URL(request.url).searchParams.get("format") === "xlsx") {
    const book = buildClientQuoteBook({ title: row.title, cover, indirect, lines });
    const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${row.code}.xlsx"`,
      },
    });
  }
  return NextResponse.json({ ...row, cover, indirect, lines, locked: sheetsLocked(sheet.status, sheet.gate), same });
}

export async function PUT(request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { title?: string; cover?: unknown; indirect?: unknown; lines?: unknown } | null;
  const title = String(body?.title || "").trim();
  if (!title) return jsonError("Nhập tên công việc.", 400);
  const current = await gate.supabase.from("client_quotes").select("project_id").eq("id", id).maybeSingle();
  const projectId = (current.data as { project_id?: string } | null)?.project_id;
  if (projectId) {
    const state = await gate.supabase.from("projects").select("status, gate").eq("id", projectId).maybeSingle();
    const sheet = (state.data || {}) as { status?: string; gate?: string };
    if (sheetsLocked(sheet.status, sheet.gate)) return jsonError("Công trình đã chạy, không sửa báo giá.", 400);
  }
  const cover = asCover(body?.cover);
  const indirect = asIndirect(body?.indirect);
  const lines = asQuoteLines(body?.lines);
  const updated = await gate.supabase.from("client_quotes").update({
    title,
    cover: cover as unknown as Json,
    indirect: indirect as unknown as Json,
    lines: lines as unknown as Json,
  }).eq("id", id).select("id").maybeSingle();
  if (updated.error) return jsonError(updated.error.message, 400);
  if (!updated.data) return jsonError("Không tìm thấy báo giá.", 404);
  return NextResponse.json({ id });
}
