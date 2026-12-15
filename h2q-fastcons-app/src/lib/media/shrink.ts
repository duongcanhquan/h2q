import sharp from "sharp";

export async function shrinkImage(bytes: Uint8Array, name: string, type: string, maxEdge = 1600) {
  const image = type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(name);
  if (!image || type === "image/gif" || type === "image/svg+xml") {
    return { bytes, name, type: type || "application/octet-stream" };
  }
  try {
    const buffer = Buffer.from(bytes);
    const meta = await sharp(buffer, { failOn: "none" }).metadata();
    const edge = Math.max(meta.width || 0, meta.height || 0);
    const upright = !meta.orientation || meta.orientation <= 1;
    const alreadyJpeg = (type === "image/jpeg" || meta.format === "jpeg") && upright;
    if (alreadyJpeg && edge > 0 && edge <= maxEdge && bytes.byteLength <= 700 * 1024) {
      return { bytes, name, type: "image/jpeg" };
    }
    const out = await sharp(buffer, { failOn: "none" })
      .rotate()
      .resize(maxEdge, maxEdge, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 72, mozjpeg: true })
      .toBuffer();
    const displayable = type === "image/jpeg" || type === "image/png" || type === "image/webp";
    if (edge <= maxEdge && displayable && out.length >= bytes.byteLength) return { bytes, name, type };
    return {
      bytes: new Uint8Array(out),
      name: name.replace(/\.[^.]+$/, "") + ".jpg",
      type: "image/jpeg",
    };
  } catch {
    throw new Error("Không đọc được ảnh. Hãy chụp lại hoặc chọn ảnh JPEG.");
  }
}
