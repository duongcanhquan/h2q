export function pastClaimDay(workDate: string, today: string) {
  return workDate.slice(0, 10) < today.slice(0, 10);
}

export function claimPhotoDay(kind: string, workDate: string, today: string) {
  if (kind === "sua_ngay") return workDate.slice(0, 10) <= today.slice(0, 10);
  return pastClaimDay(workDate, today);
}

function decodeKey(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

function claimPhotoKey(url: string) {
  const raw = url.trim();
  if (!raw) return "";
  if (raw.startsWith("/api/files?key=")) {
    return decodeKey(raw.slice("/api/files?key=".length).split("&")[0] || "");
  }
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  if (publicUrl && raw.startsWith(`${publicUrl}/`)) {
    return decodeKey(raw.slice(publicUrl.length + 1).split("?")[0] || "");
  }
  return "";
}

function claimPhotoKeyAny(url: string) {
  const stored = claimPhotoKey(url);
  if (stored) return stored;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    return decodeKey(parsed.pathname.replace(/^\//, ""));
  } catch {
    return "";
  }
}

function claimPhotoKeyOk(key: string, owner?: string) {
  if (!key || key.includes("..") || key.includes("\\")) return false;
  const parts = key.split("/");
  if (parts.length < 3 || !parts[0] || parts[1] !== "cham-cong") return false;
  if (owner && parts[0] !== owner) return false;
  if (!/\.(jpe?g|png|webp|heic|heif)$/i.test(parts[parts.length - 1] || "")) return false;
  return parts.slice(2).every((part) => Boolean(part) && part !== ".");
}

export function claimPhotoOk(url: string, owner?: string) {
  return claimPhotoKeyOk(claimPhotoKey(url), owner);
}

export function claimPhotoHref(url: string) {
  const key = claimPhotoKeyAny(url);
  if (!claimPhotoKeyOk(key)) return "";
  return `/api/files?key=${encodeURIComponent(key)}`;
}

export function claimPhotoShown(url: string) {
  return Boolean(claimPhotoHref(url));
}

export function claimPhotoUrls(input: unknown, owner?: string) {
  const list = Array.isArray(input) ? input : [];
  return list.map((value) => String(value || "").trim()).filter((value) => claimPhotoOk(value, owner)).slice(0, 2);
}

export function todayOtPending(claims: { work_date: string; kind: string; status: string }[], today: string) {
  const day = today.slice(0, 10);
  return claims.some((row) => String(row.work_date).slice(0, 10) === day && row.kind === "lam_them" && row.status === "cho");
}

export function dayOtTaken(claims: { work_date: string; kind: string; status: string }[], workDate: string) {
  const day = workDate.slice(0, 10);
  return claims.some((row) => String(row.work_date).slice(0, 10) === day && row.kind === "lam_them" && (row.status === "cho" || row.status === "nhan"));
}
