import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { sitePhotoKey } from "@/lib/storage/href";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const raw = new URL(request.url).searchParams.get("key") || "";
  const key = sitePhotoKey(raw) || raw.trim();
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    return jsonError("Không mở được tệp.", 400);
  }
  const downloaded = await gate.supabase.storage.from("site-photos").download(key);
  if (downloaded.error || !downloaded.data) return jsonError("Không mở được tệp.", 404);
  const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
  const type = downloaded.data.type || "application/octet-stream";
  return new NextResponse(bytes, {
    headers: {
      "content-type": type,
      "cache-control": "private, max-age=60",
      "x-content-type-options": "nosniff",
    },
  });
}
