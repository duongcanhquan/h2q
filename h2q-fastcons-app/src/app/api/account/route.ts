import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const found = await gate.supabase.from("profiles").select("full_name, email, avatar_url").eq("id", gate.user.id).maybeSingle();
  const row = found.error && /avatar_url|schema cache|column/i.test(found.error.message)
    ? await gate.supabase.from("profiles").select("full_name, email").eq("id", gate.user.id).maybeSingle()
    : found;
  if (row.error) return jsonError(row.error.message, 400);
  const profile = (row.data || {}) as { full_name?: string | null; email?: string | null; avatar_url?: string | null };
  const access = await loadAccess(gate.supabase, gate.user.id);
  return NextResponse.json({
    full_name: profile.full_name || "",
    email: profile.email || gate.user.email || "",
    avatar_url: profile.avatar_url || "",
    app_role: access.role,
    duties: access.duties,
  });
}

export async function PATCH(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as { full_name?: unknown; avatar_url?: unknown } | null;
  const name = String(body?.full_name || "").trim();
  const avatar = String(body?.avatar_url || "").trim();
  if (name.length < 2 || name.length > 80) return jsonError("Họ tên từ 2 đến 80 ký tự.", 400);
  if (avatar && !/^https?:\/\//.test(avatar)) return jsonError("Ảnh đại diện không hợp lệ.", 400);
  const saved = await gate.supabase.rpc("save_my_profile", { p_name: name, p_avatar: avatar || null });
  if (saved.error) {
    if (/save_my_profile|schema cache|does not exist/i.test(saved.error.message)) {
      return jsonError("Chưa có hàm lưu hồ sơ. Hãy chạy file SQL tài khoản trên Supabase.", 400);
    }
    return jsonError(saved.error.message, 400);
  }
  try {
    const admin = createSupabaseAdmin();
    await admin.auth.admin.updateUserById(gate.user.id, { user_metadata: { full_name: name } });
  } catch {
    // Tên trên hồ sơ đã lưu. Khóa bí mật chỉ cần khi đổi mật khẩu.
  }
  return NextResponse.json({ full_name: name, avatar_url: avatar });
}
