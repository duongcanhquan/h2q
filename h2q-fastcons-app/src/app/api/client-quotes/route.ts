import { NextResponse } from "next/server";
import { blankCover, blankIndirect, blankQuoteLines } from "@/lib/construction/client-quote";
import { sheetsLocked } from "@/lib/construction/rules";
import { jsonError } from "@/lib/data/field";
import { requireAdmin, requireAnyDuty } from "@/lib/data/people";
import { projectByCode } from "@/lib/data/registers";
import type { Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["bao_gia"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const code = new URL(request.url).searchParams.get("project") || "";
  if (!code) return jsonError("Chọn công trình.", 400);
  try {
    const project = await projectByCode(gate.supabase, code, gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const rows = await gate.supabase.from("client_quotes").select("id, code, title, quote_date").eq("project_id", project.id).order("created_at", { ascending: false });
    if (rows.error) {
      return jsonError(/schema cache|does not exist|relation/i.test(rows.error.message) ? "Chưa chạy file SQL báo giá khách trên Supabase." : rows.error.message, 400);
    }
    const state = await gate.supabase.from("projects").select("status, gate").eq("id", project.id).maybeSingle();
    const sheet = (state.data || {}) as { status?: string; gate?: string };
    return NextResponse.json({ project, locked: sheetsLocked(sheet.status, sheet.gate), rows: rows.data || [] });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được báo giá.", 400);
  }
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as { project?: string; title?: string } | null;
  try {
    const project = await projectByCode(gate.supabase, String(body?.project || ""), gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const state = await gate.supabase.from("projects").select("status, gate").eq("id", project.id).maybeSingle();
    const sheet = (state.data || {}) as { status?: string; gate?: string };
    if (sheetsLocked(sheet.status, sheet.gate)) return jsonError("Công trình đã chạy, không tạo thêm báo giá.", 400);
    const count = await gate.supabase.from("client_quotes").select("id").eq("project_id", project.id);
    if (count.error) {
      return jsonError(/schema cache|does not exist|relation/i.test(count.error.message) ? "Chưa chạy file SQL báo giá khách trên Supabase." : count.error.message, 400);
    }
    const code = `BG-${String((count.data || []).length + 1).padStart(2, "0")}`;
    const title = String(body?.title || "").trim() || project.name;
    const inserted = await gate.supabase.from("client_quotes").insert({
      project_id: project.id,
      code,
      title,
      quote_date: new Date().toISOString().slice(0, 10),
      cover: { ...blankCover(), job: title, number: code, date: new Date().toISOString().slice(0, 10) } as unknown as Json,
      indirect: blankIndirect() as unknown as Json,
      lines: blankQuoteLines() as unknown as Json,
    }).select("id, code").single();
    if (inserted.error) return jsonError(inserted.error.message, 400);
    return NextResponse.json(inserted.data);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tạo được báo giá.", 400);
  }
}
