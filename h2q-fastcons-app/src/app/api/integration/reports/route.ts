import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { listReports, saveDiary } from "@/lib/integration/load";
import { daySpan, pageQuery } from "@/lib/integration/read";
import { parseDiaryWrite } from "@/lib/integration/write";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const from = (url.searchParams.get("from_date") || "").slice(0, 10);
  const to = (url.searchParams.get("to_date") || "").slice(0, 10);
  if ((from || to) && daySpan(from, to) === null) {
    return NextResponse.json({ error: "bad_request", message: "from_date và to_date phải đi cùng nhau, dạng YYYY-MM-DD, không quá 62 ngày." }, { status: 400 });
  }
  const page = pageQuery(url.searchParams);
  try {
    const listed = await listReports(createSupabaseAdmin(), {
      projectId: url.searchParams.get("project_id") || "",
      from,
      to,
      rangeFrom: page.from,
      rangeTo: page.to,
    });
    if (listed.missing) return NextResponse.json({ error: "not_found", message: "Không tìm thấy dự án." }, { status: 404 });
    return NextResponse.json({ data: listed.data, page: page.page, limit: page.limit, total: listed.total });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const parsed = parseDiaryWrite(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: "bad_request", message: parsed.message }, { status: 400 });
  try {
    const saved = await saveDiary(createSupabaseAdmin(), parsed.value);
    if (!saved.report) return NextResponse.json({ error: saved.status === 404 ? "not_found" : "bad_request", message: saved.error }, { status: saved.status });
    return NextResponse.json(saved.report, { status: saved.status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
