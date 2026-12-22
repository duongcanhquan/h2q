type Hit = { at: number; status: number; body: unknown };

const memory = new Map<string, Hit>();
const flights = new Map<string, { id: number; promise: Promise<{ ok: boolean; status: number; body: unknown }> }>();
let flightSeq = 0;

/** A hit younger than this is shown as-is. Older hits still paint immediately, then refresh behind the screen. */
const FRESH_MS = 90_000;
const KEEP_MS = 10 * 60_000;
const STORE = "h2q-cache";

function pack(hit: Hit) {
  return { ok: hit.status >= 200 && hit.status < 300, status: hit.status, body: hit.body };
}

let persistTimer = 0;

export function keepOnDisk(url: string) {
  const path = url.split("?")[0];
  if (path.startsWith("/api/auth/session") || path.startsWith("/api/settings") || path.startsWith("/api/directory")) return true;
  if (path === "/api/admin/overview" || path === "/api/admin/users") return true;
  if (path === "/api/papers" || path === "/api/payroll" || path === "/api/surveys" || path === "/api/approvals") return true;
  if (path.startsWith("/api/registers/")) return true;
  if (path.startsWith("/api/projects")) return true;
  return false;
}

function remember(url: string, status: number, body: unknown) {
  memory.set(url, { at: Date.now(), status, body });
  if (typeof window === "undefined" || !keepOnDisk(url)) return;
  window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => {
    try {
      const rows = [...memory.entries()]
        .filter(([key, hit]) => keepOnDisk(key) && Date.now() - hit.at < KEEP_MS)
        .slice(-24)
        .map(([key, hit]) => ({ url: key, ...hit }));
      sessionStorage.setItem(STORE, JSON.stringify(rows));
    } catch {
      sessionStorage.removeItem(STORE);
    }
  }, 500);
}

if (typeof window !== "undefined") {
  try {
    const rows = JSON.parse(sessionStorage.getItem(STORE) || "[]") as { url: string; at: number; status: number; body: unknown }[];
    for (const row of rows) {
      if (row.url && Date.now() - row.at < KEEP_MS) memory.set(row.url, { at: row.at, status: row.status, body: row.body });
    }
  } catch {
    sessionStorage.removeItem(STORE);
  }
}

export function peek(url: string) {
  return memory.get(url) || null;
}

export function clearDiskCache(store?: { removeItem(key: string): void }) {
  memory.clear();
  flights.clear();
  if (typeof window !== "undefined") window.clearTimeout(persistTimer);
  const target = store || (typeof sessionStorage === "undefined" ? null : sessionStorage);
  try {
    target?.removeItem(STORE);
  } catch {
    /* private mode */
  }
}

export function invalidate(url?: string) {
  if (!url) {
    memory.clear();
    return;
  }
  for (const key of memory.keys()) {
    if (key === url || key.startsWith(`${url}?`) || key.startsWith(`${url}/`)) memory.delete(key);
  }
}

/** Invalidate only the families touched by a mutation — avoid wiping unrelated caches. */
export function invalidateAfterMutation(path: string) {
  const base = path.split("?")[0];
  if (base.startsWith("/api/auth/login") || base.startsWith("/api/auth/logout")) {
    clearDiskCache();
    return;
  }
  if (base.startsWith("/api/measurements") || base.startsWith("/api/approvals")) {
    invalidate("/api/approvals");
    invalidate("/api/projects");
    return;
  }
  if (base.startsWith("/api/diaries") || base.startsWith("/api/attendance")) {
    invalidate("/api/diaries");
    invalidate("/api/projects");
    return;
  }
  if (base.startsWith("/api/documents")) {
    invalidate("/api/documents");
    return;
  }
  if (base.startsWith("/api/photos")) return;
  if (base.startsWith("/api/admin")) {
    invalidate("/api/admin");
    invalidate("/api/auth/session");
    return;
  }
  if (base.startsWith("/api/registers/")) {
    invalidate(base);
    return;
  }
  if (base.startsWith("/api/projects")) {
    invalidate("/api/projects");
    return;
  }
  for (const key of [...memory.keys()]) {
    if (key.startsWith("/api/auth/session") || key.startsWith("/api/settings")) continue;
    memory.delete(key);
  }
}

function load(url: string) {
  const pending = flights.get(url);
  if (pending) return pending.promise;
  const id = ++flightSeq;
  const job = (async () => {
    const response = await fetch(url, { credentials: "include" });
    const body = (await response.json().catch(() => ({}))) as unknown;
    if (response.ok) remember(url, response.status, body);
    return { ok: response.ok, status: response.status, body };
  })().finally(() => {
    const current = flights.get(url);
    if (current?.id === id) flights.delete(url);
  });
  flights.set(url, { id, promise: job });
  return job;
}

export async function getJson(url: string, force = false) {
  if (!force) {
    const hit = memory.get(url);
    if (hit && Date.now() - hit.at < FRESH_MS) return pack(hit);
    const pending = flights.get(url);
    if (pending && !hit) return pending.promise;
    if (hit) {
      void load(url);
      return pack(hit);
    }
  }
  return load(url);
}

export function warm(url: string) {
  const hit = memory.get(url);
  if (hit && Date.now() - hit.at < FRESH_MS) return;
  if (flights.has(url)) return;
  void getJson(url).catch(() => undefined);
}

/** Prefetch common screens after login / on idle. */
export function warmShell() {
  warm("/api/auth/session");
  warm("/api/projects?lite=1");
  warm("/api/admin/overview");
}
