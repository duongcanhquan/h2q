"use client";

import { useCallback, useState } from "react";
import { forgetGeoOk, geoDenied, phoneScreen, preciseTimeoutMs, readClockFix, rememberGeoOk, type ClockRead } from "@/lib/geo/clock-geo";

export type GeoFix = {
  lat: number;
  lng: number;
  accuracy: number;
  at: number;
};

export function useGeolocation() {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const readOnce = useCallback((precise: boolean, timeout = precise ? 12_000 : 8_000) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return Promise.resolve<ClockRead>({ ok: false, code: 2 });
    }
    return new Promise<ClockRead>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            ok: true,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        },
        (err) => {
          resolve({ ok: false, code: err.code });
        },
        precise
          ? { enableHighAccuracy: true, timeout, maximumAge: 0 }
          : { enableHighAccuracy: false, timeout, maximumAge: 30_000 },
      );
    });
  }, []);

  const capture = useCallback((precise = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Thiết bị không hỗ trợ GPS");
      return Promise.resolve(null);
    }
    setLoading(true);
    setError("");
    return readOnce(precise).then((result) => {
      if (!result.ok) {
        setError(result.code === 1 ? "Chưa cho phép vị trí" : "Không lấy được GPS");
        setLoading(false);
        if (geoDenied(result.code) && typeof window !== "undefined") forgetGeoOk(window.localStorage);
        return null;
      }
      const next = { lat: result.lat, lng: result.lng, accuracy: result.accuracy, at: Date.now() };
      setFix(next);
      setLoading(false);
      if (typeof window !== "undefined") rememberGeoOk(window.localStorage);
      return next;
    });
  }, [readOnce]);

  const captureClock = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Thiết bị không hỗ trợ GPS");
      return Promise.resolve(null);
    }
    setLoading(true);
    setError("");
    let denied = false;
    const failCopy = () => (phoneScreen()
      ? "Không lấy được vị trí."
      : "Không lấy được vị trí. Máy tính cần bật Vị trí rồi Cho phép trình duyệt.");
    return readClockFix(async (precise) => {
      const result = await readOnce(precise, precise ? preciseTimeoutMs(phoneScreen()) : 10_000);
      if (!result.ok && geoDenied(result.code)) denied = true;
      return result;
    }, !phoneScreen()).then((found) => {
      setLoading(false);
      if (!found) {
        if (denied && typeof window !== "undefined") forgetGeoOk(window.localStorage);
        setError(denied ? "Chưa cho phép vị trí" : failCopy());
        return null;
      }
      const next = { ...found, at: Date.now() };
      setFix(next);
      if (typeof window !== "undefined") rememberGeoOk(window.localStorage);
      return next;
    }).catch(() => {
      setLoading(false);
      setError(failCopy());
      return null;
    });
  }, [readOnce]);

  return { fix, loading, error, capture, captureClock, setFix };
}
