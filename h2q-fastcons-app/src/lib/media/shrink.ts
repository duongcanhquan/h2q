import sharp from "sharp";

export async function shrinkImage(bytes: Uint8Array, name: string, type: string, maxEdge = 1600) {
  const image = type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(name);
  if (!image || type === "image/gif" || type === "image/svg+xml") {
    return { bytes, name, type: type || "application/octet-stream" };
  }
  try {
    const out = await sharp(Buffer.from(bytes), { failOn: "none" })
      .rotate()
      .resize(maxEdge, maxEdge, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 72, mozjpeg: true })
      .toBuffer();
    const displayable = type === "image/jpeg" || type === "image/png" || type === "image/webp";
    if (displayable && out.length >= bytes.byteLength) return { bytes, name, type };
    return {
      bytes: new Uint8Array(out),
      name: name.replace(/\.[^.]+$/, "") + ".jpg",
      type: "image/jpeg",
    };
  } catch {
    throw new Error("Không đọc được ảnh. Hãy chụp lại hoặc chọn ảnh JPEG.");
  }
}
