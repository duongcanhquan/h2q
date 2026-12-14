import sharp from "sharp";

const MAX_EDGE = 1600;

export async function shrinkImage(bytes: Uint8Array, name: string, type: string) {
  const image = type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(name);
  if (!image || type === "image/gif") return { bytes, name, type: type || "application/octet-stream" };
  try {
    const out = await sharp(Buffer.from(bytes))
      .rotate()
      .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer();
    return {
      bytes: new Uint8Array(out),
      name: name.replace(/\.[^.]+$/, "") + ".jpg",
      type: "image/jpeg",
    };
  } catch {
    throw new Error("Không đọc được ảnh. Hãy chụp lại hoặc chọn ảnh JPEG.");
  }
}
