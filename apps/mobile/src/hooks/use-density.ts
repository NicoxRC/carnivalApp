import { parseDensity } from "@onde/core/api/density";
import { binOfMetres, DENSITY_REPORT_INTERVAL_MS, type Density } from "@onde/core/density";
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, getApi, requestApi } from "@/api/client";
import { forgetDevice, getDevice } from "@/api/device";
import { readStored, writeStored } from "@/storage";

const SHARE_KEY = "onde:share-crowd";
const READ_EVERY_MS = 45_000;

export type SharePermission = "undecided" | "yes" | "no";

const isDecision = (v: unknown): v is "yes" | "no" => v === "yes" || v === "no";

interface Result {
  density: Density | null;
  share: SharePermission;
  decideShare: (value: "yes" | "no") => void;
}

/**
 * The crowd map: how many phones there are along the course. If the person
 * agrees, the phone adds itself every minute: only the 100 m stretch it is
 * in, with the anonymous device id, never its position.
 */
export function useDensity(active: boolean, userMetres: number | null, lengthMetres: number | null): Result {
  const [density, setDensity] = useState<Density | null>(null);
  const [share, setShare] = useState<SharePermission>(() => readStored(SHARE_KEY, isDecision) ?? "undecided");
  const metres = useRef(userMetres);
  const length = useRef(lengthMetres);
  useEffect(() => {
    metres.current = userMetres;
    length.current = lengthMetres;
  }, [userMetres, lengthMetres]);

  const decideShare = useCallback((value: "yes" | "no") => {
    writeStored(SHARE_KEY, value);
    setShare(value);
  }, []);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const read = async () => {
      try {
        const d = await getApi("/api/density", parseDensity);
        if (alive) setDensity(d);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404 && alive) setDensity(null);
      }
    };
    void read();
    const t = setInterval(read, READ_EVERY_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [active]);

  useEffect(() => {
    if (share !== "yes") return;
    const send = async () => {
      const m = metres.current;
      const courseLength = length.current;
      if (m === null || courseLength === null) return;
      try {
        const device = await getDevice();
        if (!device) return;
        await requestApi("/api/density", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device, bin: binOfMetres(m, courseLength) }),
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) forgetDevice();
      }
    };
    void send();
    const t = setInterval(send, DENSITY_REPORT_INTERVAL_MS);
    return () => clearInterval(t);
  }, [share]);

  return { density, share, decideShare };
}
