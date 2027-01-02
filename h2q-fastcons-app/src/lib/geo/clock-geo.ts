export const GEO_OK_KEY = "h2q-geo-ok";

type GeoStore = {
  getItem(key: string): string | null;
  setItem?(key: string, value: string): void;
  removeItem?(key: string): void;
};

type GeoNav = {
  permissions?: {
    query: (desc: PermissionDescriptor) => Promise<{ state: string }>;
  };
};

export type ClockFix = {
  lat: number;
  lng: number;
  accuracy: number;
};

export type ClockRead =
  | { ok: true; lat: number; lng: number; accuracy: number }
  | { ok: false; code: number };

export function rememberGeoOk(store: GeoStore) {
  try {
    store.setItem?.(GEO_OK_KEY, "1");
  } catch {
    // Private mode can block storage.
  }
}

export function forgetGeoOk(store: GeoStore) {
  try {
    store.removeItem?.(GEO_OK_KEY);
  } catch {
    // Private mode can block storage.
  }
}

export function geoRemembered(store: GeoStore) {
  try {
    return store.getItem(GEO_OK_KEY) === "1";
  } catch {
    return false;
  }
}

export async function geoPermissionState(nav: GeoNav | undefined) {
  try {
    const query = nav?.permissions?.query({ name: "geolocation" });
    if (!query) return "unknown";
    // Safari đôi khi không trả lời câu hỏi quyền, nên không chờ mãi.
    const status = await Promise.race([
      query,
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), 800);
      }),
    ]);
    if (status?.state === "granted" || status?.state === "denied" || status?.state === "prompt") return status.state;
    return "unknown";
  } catch {
    // Safari can reject a geolocation permission query.
    return "unknown";
  }
}

export async function geoAlreadyAllowed(nav: GeoNav | undefined) {
  return (await geoPermissionState(nav)) === "granted";
}

// Đã cho phép, hoặc máy từng lấy vị trí thành công. Safari sau khi tải lại trang hay báo "prompt" dù đã cho phép.
export async function geoQuietReady(nav: GeoNav | undefined, store: GeoStore) {
  const state = await geoPermissionState(nav);
  if (state === "denied") return false;
  if (state === "granted") return true;
  return geoRemembered(store);
}

export function geoDenied(code: number) {
  return code === 1;
}

export function preciseTimeoutMs(phone: boolean) {
  return phone ? 12_000 : 4_000;
}

export function phoneScreen(view: { matchMedia(query: string): { matches: boolean } } | undefined = typeof window === "undefined" ? undefined : window) {
  return Boolean(view?.matchMedia("(max-width: 1023px)").matches);
}

export function shouldRetryCoarse(code: number) {
  return code === 2 || code === 3;
}

export async function readClockFix(read: (precise: boolean) => Promise<ClockRead>, retryCoarse = true): Promise<ClockFix | null> {
  const precise = await read(true);
  if (precise.ok) return { lat: precise.lat, lng: precise.lng, accuracy: precise.accuracy };
  if (!retryCoarse || !shouldRetryCoarse(precise.code)) return null;
  const coarse = await read(false);
  if (!coarse.ok) return null;
  return { lat: coarse.lat, lng: coarse.lng, accuracy: coarse.accuracy };
}
