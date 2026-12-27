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

export async function geoAlreadyAllowed(nav: GeoNav | undefined) {
  try {
    const status = await nav?.permissions?.query({ name: "geolocation" });
    return status?.state === "granted";
  } catch {
    // Safari can reject a geolocation permission query. Punch still asks.
    return false;
  }
}

export function geoDenied(code: number) {
  return code === 1;
}
