const CARRIED = new Set(["/estimate", "/client-quote", "/reports", "/schedule", "/payments", "/attendance", "/stock"]);

export function projectOnScreen(pathname: string, query: string | null): string {
  const asked = (query || "").trim();
  if (asked) return asked;
  const manage = pathname.match(/^\/manage\/([^/]+)/);
  if (manage?.[1]) return decodeURIComponent(manage[1]);
  const field = pathname.match(/^\/project\/([^/]+)/);
  if (field?.[1]) return decodeURIComponent(field[1]);
  return "";
}

export function screenHref(href: string, code: string): string {
  if (!code) return href;
  const safe = encodeURIComponent(code);
  if (href === "/manage") return `/manage/${safe}`;
  if (href === "/dashboard") return `/dashboard?project=${safe}`;
  if (CARRIED.has(href)) return `${href}?project=${safe}`;
  return href;
}
