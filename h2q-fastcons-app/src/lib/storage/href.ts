export function safeHttpUrl(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol === "http:" || url.protocol === "https:") return url.toString();
  } catch {
    return "";
  }
  return "";
}

export function sitePhotoKey(url: string) {
  const raw = url.trim();
  const markers = ["/object/public/site-photos/", "/object/sign/site-photos/", "/object/authenticated/site-photos/"];
  for (const marker of markers) {
    const at = raw.indexOf(marker);
    if (at >= 0) return decodeURIComponent(raw.slice(at + marker.length).split("?")[0] || "");
  }
  if (raw.startsWith("/api/files?key=")) {
    return decodeURIComponent(raw.slice("/api/files?key=".length).split("&")[0] || "");
  }
  return "";
}

export function fileOpenHref(url: string | null | undefined) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  const key = sitePhotoKey(raw);
  if (key) return `/api/files?key=${encodeURIComponent(key)}`;
  if (raw.startsWith("/api/files?")) return raw;
  return safeHttpUrl(raw);
}
