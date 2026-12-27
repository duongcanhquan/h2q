"use client";

import { useCallback, useState } from "react";
import { forgetGeoOk, geoDenied, rememberGeoOk } from "@/lib/geo/clock-geo";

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

  const capture = useCallback((precise = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Thiết bị không hỗ trợ GPS");
      return Promise.resolve(null);
    }
    setLoading(true);
    setError("");
    return new Promise<GeoFix | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            at: Date.now(),
          };
          setFix(next);
          setLoading(false);
          if (typeof window !== "undefined") rememberGeoOk(window.localStorage);
          resolve(next);
        },
        (err) => {
          setError(err.message || "Không lấy được GPS");
          setLoading(false);
          if (geoDenied(err.code) && typeof window !== "undefined") forgetGeoOk(window.localStorage);
          resolve(null);
        },
        precise
          ? { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 }
          : { enableHighAccuracy: false, timeout: 8_000, maximumAge: 30_000 },
      );
    });
  }, []);

  return { fix, loading, error, capture, setFix };
}
