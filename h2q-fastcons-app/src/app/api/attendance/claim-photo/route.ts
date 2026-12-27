import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { storeFile } from "@/lib/storage/files";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return jsonError("Chưa có ảnh.", 400);
  }
  const type = file.type || "";
  const raster = /^(image\/jpeg|image\/jpg|image\/png|image\/webp)$/i.test(type)
    || (!type && /\.(jpe?g|png|webp)$/i.test(file.name));
  if (!raster || type === "image/svg+xml" || type === "image/gif") {
    return jsonError("Chỉ nhận ảnh JPEG, PNG hoặc WebP.", 400);
  }
  if (file.size > 15 * 1024 * 1024) {
    return jsonError("Tệp sau khi nén vẫn lớn hơn 15 MB.", 400);
  }

  try {
    const stored = await storeFile("cham-cong", file.name, new Uint8Array(await file.arrayBuffer()), file.type || "image/jpeg", 1600);
    return NextResponse.json({ file_url: `/api/files?key=${encodeURIComponent(stored.key)}`, name: stored.key, store: stored.store });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được ảnh.", 400);
  }
}
