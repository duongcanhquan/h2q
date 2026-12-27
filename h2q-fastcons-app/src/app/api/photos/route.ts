import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty, requireDuty } from "@/lib/data/people";
import { QUOTE_PHOTO_EDGE } from "@/lib/construction/supplier-catalog";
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
    const folderName = new URL(request.url).searchParams.get("folder");
    const folder = fileFolder(folderName);
    if (folder === "cham-cong") return jsonError("Ảnh chấm công gửi ở yêu cầu chấm công.", 400);
    if (folder === "khao-gia") {
      const office = await requireDuty("quan_ly");
      if (!office.user) return office.response;
      if (!type.startsWith("image/")) return jsonError("Khảo giá chỉ nhận ảnh.", 400);
    }
    const stored = await storeFile(folder, file.name, new Uint8Array(await file.arrayBuffer()), file.type || "image/jpeg", folder === "khao-gia" ? QUOTE_PHOTO_EDGE : 1600);
    return NextResponse.json({ file_url: stored.url, name: stored.key, store: stored.store });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được tệp.", 400);
  }
}
