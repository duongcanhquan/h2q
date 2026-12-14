import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as {
    current_password?: string;
    new_password?: string;
  } | null;
  const current = String(body?.current_password || "");
  const next = String(body?.new_password || "");
  if (next.length < 6) return jsonError("Mật khẩu mới cần ít nhất 6 ký tự.", 400);
  const email = gate.user.email;
  if (!email) return jsonError("Tài khoản không có email.", 400);

  const probe = await createSupabaseServer();
  const check = await probe.auth.signInWithPassword({ email, password: current });
  if (check.error) return jsonError("Mật khẩu hiện tại không đúng.", 400);

  const admin = createSupabaseAdmin();
  const updated = await admin.auth.admin.updateUserById(gate.user.id, { password: next });
  if (updated.error) return jsonError(updated.error.message, 400);
  return NextResponse.json({ ok: true });
}
