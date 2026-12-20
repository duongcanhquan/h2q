import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";
import { fileFolder, storeFile } from "@/lib/storage/files";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const gate = await requireAnyDuty(["thi_cong", "quan_ly", "ke_toan", "ke_toan_truong", "an_toan", "nhan_su"]);
  if (!gate.user || !gate.supabase) return gate.response;

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return jsonError("Chưa có ảnh hoặc video.", 400);
  }
  const type = file.type || "";
  const pdf = type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!type.startsWith("image/") && !type.startsWith("video/") && !pdf) {
    return jsonError("Chỉ nhận ảnh, video hoặc file PDF.", 400);
  }
  if (file.size > 15 * 1024 * 1024) {
    return jsonError("Tệp sau khi nén vẫn lớn hơn 15 MB.", 400);
  }

  try {
    const folder = fileFolder(new URL(request.url).searchParams.get("folder"));
    const stored = await storeFile(folder, file.name, new Uint8Array(await file.arrayBuffer()), file.type || "image/jpeg");
    return NextResponse.json({ file_url: stored.url, name: stored.key, store: stored.store });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được tệp.", 400);
  }
}
