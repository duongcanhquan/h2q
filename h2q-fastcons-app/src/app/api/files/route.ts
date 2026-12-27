import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";
import { canReviewAttendance } from "@/lib/construction/duties";
import { sitePhotoKey } from "@/lib/storage/href";
import { readStoredFile } from "@/lib/storage/files";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const raw = new URL(request.url).searchParams.get("key") || "";
  const key = sitePhotoKey(raw) || raw.trim();
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    return jsonError("Không mở được tệp.", 400);
  }
  if (key.includes("/cham-cong/")) {
    const owner = key.split("/")[0] || "";
    const access = await loadAccess(gate.supabase, gate.user.id);
    if (owner !== gate.user.id && !canReviewAttendance(access.role, access.duties)) {
      return jsonError("Không mở được tệp.", 403);
    }
  }
  const stored = await readStoredFile(key);
  if (!stored) return jsonError("Không mở được tệp.", 404);
  const type = stored.type || "application/octet-stream";
  if (key.includes("/cham-cong/")) {
    const raster = /^(image\/jpeg|image\/jpg|image\/png|image\/webp)$/i.test(type)
      || /\.(jpe?g|png|webp)$/i.test(key);
    if (!raster || type === "image/svg+xml" || /\.svg$/i.test(key)) {
      return jsonError("Không mở được tệp.", 400);
    }
  }
  return new NextResponse(stored.bytes, {
    headers: {
      "content-type": key.includes("/cham-cong/") && !type.startsWith("image/") ? "image/jpeg" : type,
      "cache-control": "private, max-age=60",
      "x-content-type-options": "nosniff",
    },
  });
}
