import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { oneReport, patchDiary } from "@/lib/integration/load";
import { parseDiaryPatch } from "@/lib/integration/write";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const id = decodeURIComponent((await params).id);
  if (id === "export") return NextResponse.json({ error: "not_found", message: "Dùng /api/integration/reports/export." }, { status: 404 });
  try {
    const report = await oneReport(createSupabaseAdmin(), id);
    if (!report) return NextResponse.json({ error: "not_found", message: "Không tìm thấy báo cáo." }, { status: 404 });
    return NextResponse.json(report);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const id = decodeURIComponent((await params).id);
  const parsed = parseDiaryPatch(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: "bad_request", message: parsed.message }, { status: 400 });
  try {
    const saved = await patchDiary(createSupabaseAdmin(), id, parsed.value);
    if (!saved.report) return NextResponse.json({ error: saved.status === 404 ? "not_found" : "bad_request", message: saved.error }, { status: saved.status });
    return NextResponse.json(saved.report);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
