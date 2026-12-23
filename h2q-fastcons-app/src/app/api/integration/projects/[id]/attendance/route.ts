import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { listAttendance } from "@/lib/integration/load";
import { daySpan, pageQuery } from "@/lib/integration/read";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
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
    const listed = await listAttendance(createSupabaseAdmin(), decodeURIComponent((await params).id), {
      from,
      to,
      rangeFrom: page.from,
      rangeTo: page.to,
    });
    if (!listed) return NextResponse.json({ error: "not_found", message: "Không tìm thấy dự án." }, { status: 404 });
    return NextResponse.json({ data: listed.data, page: page.page, limit: page.limit, total: listed.total });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
