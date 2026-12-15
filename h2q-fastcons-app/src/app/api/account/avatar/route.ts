import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { shrinkImage } from "@/lib/media/shrink";
import { storeFile } from "@/lib/storage/files";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) return jsonError("Chưa chọn ảnh.", 400);
  if (file.size > 15 * 1024 * 1024) return jsonError("Ảnh lớn hơn 15 MB.", 400);
  if (!file.type.startsWith("image/")) return jsonError("Hãy chọn một ảnh.", 400);
  try {
    const slim = await shrinkImage(new Uint8Array(await file.arrayBuffer()), file.name, file.type || "image/jpeg");
    const stored = await storeFile("dai-dien", slim.name, slim.bytes, slim.type);
    const profile = await gate.supabase.from("profiles").select("full_name").eq("id", gate.user.id).maybeSingle();
    const name = String((profile.data as { full_name?: string | null } | null)?.full_name || "").trim();
    if (name.length < 2) return NextResponse.json({ avatar_url: stored.url, pending: true });
    const saved = await gate.supabase.rpc("save_my_profile", { p_name: name, p_avatar: stored.url });
    if (saved.error && /save_my_profile|schema cache|does not exist/i.test(saved.error.message)) {
      return jsonError("Ảnh đã tải lên nhưng chưa gắn vào hồ sơ. Hãy chạy file SQL tài khoản.", 400);
    }
    if (saved.error) return jsonError(saved.error.message, 400);
    return NextResponse.json({ avatar_url: stored.url, pending: false });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được ảnh.", 400);
  }
}
