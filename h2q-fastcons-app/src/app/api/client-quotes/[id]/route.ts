import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { asCover, asIndirect, asQuoteLines } from "@/lib/construction/client-quote";
import { buildClientQuoteBook } from "@/lib/construction/client-quote-sheet";
import { jsonError } from "@/lib/data/field";
import { requireAdmin } from "@/lib/data/people";
import type { ClientQuoteRow, Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const gate = await requireAdmin();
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
  return NextResponse.json({ ...row, cover, indirect, lines });
}

export async function PUT(request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { title?: string; cover?: unknown; indirect?: unknown; lines?: unknown } | null;
  const title = String(body?.title || "").trim();
  if (!title) return jsonError("Nhập tên công việc.", 400);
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
