"use client";

import { useCallback, useState } from "react";
import { forgetGeoOk, geoDenied, geoQuietReady, phoneScreen, preciseTimeoutMs, rememberGeoOk, type ClockRead } from "@/lib/geo/clock-geo";
import { geoDeadline, takeClockFix, type ClockTake } from "@/lib/geo/clock-gate";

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

  const captureClock = useCallback(async (): Promise<ClockTake> => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return { ok: false, reason: "khong_ho_tro" };
    setLoading(true);
    let found: ClockTake;
    try {
      found = await takeClockFix((precise) => {
        const limit = precise ? preciseTimeoutMs(phoneScreen()) : 10_000;
        const read = readOnce(precise, limit);
        // Chưa cấp quyền thì chờ lâu hơn để người dùng kịp bấm Cho phép.
        const ready = typeof window === "undefined" ? Promise.resolve(false) : geoQuietReady(navigator, window.localStorage);
        return geoDeadline(read, ready.then((ok) => limit + (ok ? 5_000 : 45_000)));
      });
    } catch {
      found = { ok: false, reason: "khong_bat" };
    }
    setLoading(false);
    try {
      if (found.ok) rememberGeoOk(window.localStorage);
      else if (found.reason === "tu_choi") forgetGeoOk(window.localStorage);
    } catch {
      // Trình duyệt chặn bộ nhớ vẫn chấm được.
    }
    return found;
  }, [readOnce]);

  return { fix, loading, error, capture, captureClock, setFix };
}
