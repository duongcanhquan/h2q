import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { listDocuments } from "@/lib/integration/load";
import { pageQuery } from "@/lib/integration/read";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const page = pageQuery(url.searchParams);
  try {
    const ref = decodeURIComponent((await params).id);
    const listed = await listDocuments(createSupabaseAdmin(), ref, {
      category: (url.searchParams.get("category") || "").trim(),
      from: page.from,
      to: page.to,
    });
    if (!listed) return NextResponse.json({ error: "not_found", message: "Không tìm thấy dự án." }, { status: 404 });
    return NextResponse.json({ data: listed.data, page: page.page, limit: page.limit, total: listed.total });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
