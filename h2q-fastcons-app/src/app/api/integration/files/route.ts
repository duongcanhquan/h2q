import { NextResponse } from "next/server";
import { integrationDenied } from "@/lib/integration/gate";
import { downloadIntegrationFile, storeIntegrationFile } from "@/lib/integration/load";
import { sitePhotoKey } from "@/lib/storage/href";
import { MEDIA_BYTES, uploadKind } from "@/lib/media/kinds";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

function fileKey(request: Request) {
  const raw = new URL(request.url).searchParams.get("key") || "";
  const key = sitePhotoKey(raw) || raw.trim();
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\")) return "";
  return key;
}

export async function GET(request: Request) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const key = fileKey(request);
  if (!key) return NextResponse.json({ error: "bad_request", message: "Thiếu mã tệp." }, { status: 400 });
  try {
    const file = await downloadIntegrationFile(createSupabaseAdmin(), key);
    if (!file) return NextResponse.json({ error: "not_found", message: "Không mở được tệp." }, { status: 404 });
    return new NextResponse(file.bytes, {
      headers: {
        "content-type": file.type,
        "cache-control": "private, max-age=60",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: "bad_request", message: "Chưa có ảnh hoặc tệp." }, { status: 400 });
  }
  const kind = uploadKind(file.name, file.type || "");
  if (!kind) return NextResponse.json({ error: "bad_request", message: "Chỉ nhận ảnh, video, PDF hoặc Excel." }, { status: 400 });
  if (file.size > MEDIA_BYTES) return NextResponse.json({ error: "bad_request", message: "Tệp lớn hơn 15 MB." }, { status: 400 });
  try {
    const stored = await storeIntegrationFile(createSupabaseAdmin(), file.name, new Uint8Array(await file.arrayBuffer()), file.type || "application/octet-stream");
    return NextResponse.json(stored, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không lưu được tệp.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
