import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { oneProject } from "@/lib/integration/load";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  try {
    const ref = decodeURIComponent((await params).id);
    const project = await oneProject(createSupabaseAdmin(), ref);
    if (!project) return NextResponse.json({ error: "not_found", message: "Không tìm thấy dự án." }, { status: 404 });
    return NextResponse.json(project);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
