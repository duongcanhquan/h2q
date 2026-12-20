export function isPublicPath(pathname: string): boolean {
  const path = pathname.split("?")[0] || "";
  return (
    path.startsWith("/login") ||
    path.startsWith("/rules") ||
    path.startsWith("/rules-files/") ||
    path.startsWith("/rules-art/") ||
    path.startsWith("/api/auth") ||
    path.startsWith("/api/health") ||
    path.startsWith("/_next") ||
    path.startsWith("/icons") ||
    path === "/manifest.webmanifest" ||
    path === "/favicon.ico" ||
    path === "/sw.js" ||
    path.startsWith("/workbox")
  );
}
