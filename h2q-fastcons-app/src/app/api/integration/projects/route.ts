import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { listProjects } from "@/lib/integration/load";
import { pageQuery, projectStatus } from "@/lib/integration/read";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

function failed(err: unknown) {
  const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
  const status = /SUPABASE_SECRET_KEY/.test(message) ? 503 : 500;
  return NextResponse.json({ error: status === 503 ? "integration_not_configured" : "server_error", message }, { status });
}

export async function GET(request: Request) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const page = pageQuery(url.searchParams);
  try {
    const listed = await listProjects(createSupabaseAdmin(), {
      status: projectStatus(url.searchParams.get("status")),
      search: url.searchParams.get("search") || "",
      from: page.from,
      to: page.to,
    });
    return NextResponse.json({ data: listed.data, page: page.page, limit: page.limit, total: listed.total });
  } catch (err) {
    return failed(err);
  }
}
