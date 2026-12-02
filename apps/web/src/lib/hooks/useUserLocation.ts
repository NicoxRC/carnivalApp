"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MAX_USER_OFFSET_M, projectOnCourse, type Projection } from "@onde/core/course";
import type { Course } from "@onde/core/types";

export type LocationPermission = "unknown" | "asking" | "granted" | "denied" | "error";

export interface UserLocation {
  lat: number;
  lng: number;
  accuracyM: number | null;
  ts: number;
  projection: Projection;
  manual: boolean;
}

interface Fix {
  lat: number;
  lng: number;
  accuracyM: number | null;
  ts: number;
  manual: boolean;
}

interface Result {
  location: UserLocation | null;
  permission: LocationPermission;
  errorMessage: string | null;
  offCourse: boolean;
  request: () => void;
  setManual: (lat: number, lng: number) => void;
  clearManual: () => void;
}

const MANUAL_KEY = "sed:manual-location";

/**
 * Where the user is. The fix is kept as it came and projected on `course`
 * when there is one, so it is measured again when the course changes.
 */
export function useUserLocation(course: Course | null): Result {
  const [fix, setLocation] = useState<Fix | null>(null);
  const [permission, setPermission] = useState<LocationPermission>("unknown");
  const [errorMessage, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const hasManual = useRef(false);

  const build = useCallback(
    (lat: number, lng: number, accuracyM: number | null, manual: boolean): Fix => ({
      lat,
      lng,
      accuracyM,
      ts: Date.now(),
      manual,
    }),
    [],
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MANUAL_KEY);
      if (!saved) return;
      const { lat, lng } = JSON.parse(saved) as { lat: number; lng: number };
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        hasManual.current = true;
        setLocation(build(lat, lng, null, true));
        setPermission("granted");
      }
    } catch {}
  }, [build]);

  const request = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setPermission("error");
      setError("Este navegador no permite compartir la ubicación.");
      return;
    }
    if (watchId.current !== null) return;

    setPermission("asking");
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (hasManual.current) return;
        setPermission("granted");
        setError(null);
        setLocation(build(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, false));
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setPermission("denied");
          setError("No diste permiso de ubicación. Puedes marcar tu punto en el mapa.");
        } else {
          setPermission("error");
          setError("No se pudo leer el GPS. Puedes marcar tu punto en el mapa.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
  }, [build]);

  useEffect(() => {
    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  const setManual = useCallback(
    (lat: number, lng: number) => {
      hasManual.current = true;
      setLocation(build(lat, lng, null, true));
      setPermission("granted");
      setError(null);
      try {
        localStorage.setItem(MANUAL_KEY, JSON.stringify({ lat, lng }));
      } catch {}
    },
    [build],
  );

  const clearManual = useCallback(() => {
    hasManual.current = false;
    setLocation(null);
    try {
      localStorage.removeItem(MANUAL_KEY);
    } catch {}
    request();
  }, [request]);

  const location = useMemo<UserLocation | null>(
    () => (fix && course ? { ...fix, projection: projectOnCourse(course, fix.lat, fix.lng) } : null),
    [fix, course],
  );

  return {
    location,
    permission,
    errorMessage,
    offCourse: location !== null && location.projection.offsetM > MAX_USER_OFFSET_M,
    request,
    setManual,
    clearManual,
  };
}
