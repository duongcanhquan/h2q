import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const gate = await requireAnyDuty(["quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const body = (await request.json().catch(() => null)) as { note?: unknown } | null;
  const saved = await gate.supabase.rpc("set_project_summary", { p_code: code, p_note: String(body?.note || "") });
  if (saved.error) {
    const text = saved.error.message.replace(/^.*ERROR:\s*/i, "").split("\n")[0].trim();
    return jsonError(text || saved.error.message, 400);
  }
  return NextResponse.json({ ok: true });
}
