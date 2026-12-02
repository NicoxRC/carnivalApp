import { MAX_USER_OFFSET_M, projectOnCourse, type Projection } from "@onde/core/course";
import type { Course } from "@onde/core/types";
import * as Location from "expo-location";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { readStored, writeStored } from "@/storage";

export type LocationPermission = "unknown" | "asking" | "granted" | "denied" | "error";

export interface UserLocation {
  lat: number;
  lng: number;
  accuracyM: number | null;
  ts: number;
  projection: Projection;
  // Marked by hand on the map instead of read from the GPS.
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
  offCourse: boolean;
  request: () => void;
  setManual: (lat: number, lng: number) => void;
  clearManual: () => void;
}

// Only the spot marked by hand is kept: the GPS one is read again each time.
const MANUAL_KEY = "onde:manual-location";

const isSpot = (v: unknown): v is { lat: number; lng: number } =>
  typeof v === "object" &&
  v !== null &&
  Number.isFinite((v as { lat?: unknown }).lat) &&
  Number.isFinite((v as { lng?: unknown }).lng);

/**
 * Where the person is: the GPS, or a spot they marked on the map. The fix is
 * kept as it came and projected on `course`, so it is measured again when
 * the course changes.
 */
export function useUserLocation(course: Course | null): Result {
  const [fix, setFix] = useState<Fix | null>(() => {
    const saved = readStored(MANUAL_KEY, isSpot);
    return saved ? { ...saved, accuracyM: null, ts: Date.now(), manual: true } : null;
  });
  const [permission, setPermission] = useState<LocationPermission>(fix ? "granted" : "unknown");
  const watch = useRef<Location.LocationSubscription | null>(null);
  const hasManual = useRef(fix?.manual ?? false);

  const request = useCallback(async () => {
    if (watch.current) return;
    setPermission("asking");
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setPermission("denied");
        return;
      }
      watch.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 15_000 },
        (pos) => {
          if (hasManual.current) return;
          setPermission("granted");
          setFix({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyM: pos.coords.accuracy,
            ts: pos.timestamp,
            manual: false,
          });
        },
      );
    } catch {
      setPermission("error");
    }
  }, []);

  useEffect(
    () => () => {
      watch.current?.remove();
      watch.current = null;
    },
    [],
  );

  const setManual = useCallback((lat: number, lng: number) => {
    hasManual.current = true;
    setFix({ lat, lng, accuracyM: null, ts: Date.now(), manual: true });
    setPermission("granted");
    writeStored(MANUAL_KEY, { lat, lng });
  }, []);

  const clearManual = useCallback(() => {
    hasManual.current = false;
    setFix(null);
    writeStored(MANUAL_KEY, null);
    void request();
  }, [request]);

  const location = useMemo<UserLocation | null>(
    () => (fix && course ? { ...fix, projection: projectOnCourse(course, fix.lat, fix.lng) } : null),
    [fix, course],
  );

  return {
    location,
    permission,
    offCourse: location !== null && location.projection.offsetM > MAX_USER_OFFSET_M,
    request: () => void request(),
    setManual,
    clearManual,
  };
}
