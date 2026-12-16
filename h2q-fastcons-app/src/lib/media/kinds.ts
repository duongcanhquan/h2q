export const DOCUMENT_ACCEPT = "image/*,video/*,.pdf,.xls,.xlsx";
export const MEDIA_BYTES = 15 * 1024 * 1024;
export const VIDEO_SOURCE_BYTES = 80 * 1024 * 1024;

export function isVideoName(name: string) {
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(name);
}

export function isImageName(name: string) {
  return /\.(jpe?g|png|webp|gif|heic|heif)(\?|#|$)/i.test(name);
}

export function isPdfName(name: string) {
  return /\.pdf(\?|#|$)/i.test(name);
}

export function isSheetName(name: string) {
  return /\.xlsx?(\?|#|$)/i.test(name);
}

export function uploadKind(name: string, type: string) {
  const mime = type.toLowerCase();
  if (mime.startsWith("image/") || isImageName(name)) return "image" as const;
  if (mime.startsWith("video/") || isVideoName(name)) return "video" as const;
  if (mime === "application/pdf" || isPdfName(name)) return "pdf" as const;
  if (/excel|spreadsheet/.test(mime) || isSheetName(name)) return "sheet" as const;
  return "";
}
