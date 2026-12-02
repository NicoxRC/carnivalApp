import { parseParadeState } from "@onde/core/api/state";
import type { ParadeState } from "@onde/core/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { ApiError, getApi } from "@/api/client";
import { readEventStream } from "@/api/sse";

export type Connection = "connecting" | "live" | "retrying" | "offline";

interface Result {
  state: ParadeState | null;
  connection: Connection;
  // Server time minus phone time: the ETA is computed with the server's clock.
  clockOffsetMs: number;
  receivedAt: number | null;
  refresh: () => void;
}

const RETRY_BASE_MS = 1500;
const RETRY_MAX_MS = 20_000;
const CHECK_EVERY_MS = 15_000;
const STALE_AFTER_MS = 30_000;

/**
 * The current parade, live. The snapshot comes first (`/api/state`), then the
 * stream keeps it up to date; if the stream drops, it is opened again with a
 * growing wait and the snapshot is read every now and then as a fallback.
 */
export function useParadeState(): Result {
  const [state, setState] = useState<ParadeState | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [clockOffsetMs, setClockOffset] = useState(0);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [reopen, setReopen] = useState(0);

  const attempts = useRef(0);
  const last = useRef<ParadeState | null>(null);
  const streamParadeId = useRef<string | null>(null);

  const apply = useCallback((incoming: ParadeState) => {
    const previous = last.current;
    // An older snapshot of the same parade (a slow request) does not undo a newer one.
    if (previous && previous.paradeId === incoming.paradeId && incoming.serverTs < previous.serverTs) return;
    last.current = incoming;
    setState(incoming);
    setClockOffset(incoming.serverTs - Date.now());
    setReceivedAt(Date.now());
    setConnection("live");
    attempts.current = 0;
    // Another parade became the current one: the stream follows the old one.
    if (streamParadeId.current && streamParadeId.current !== incoming.paradeId) {
      streamParadeId.current = null;
      setReopen((n) => n + 1);
    }
  }, []);

  const refresh = useCallback(
    () =>
      void getApi("/api/state", parseParadeState).then(apply, (e: unknown) => {
        // No current parade is an answer, not a failure.
        if (e instanceof ApiError && e.status === 404) setConnection("live");
        else setConnection((c) => (c === "live" ? "retrying" : "offline"));
      }),
    [apply],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    let reconnect: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      try {
        await readEventStream(
          "/api/state/stream",
          (data) => {
            try {
              const incoming = parseParadeState(JSON.parse(data));
              streamParadeId.current = incoming.paradeId;
              apply(incoming);
            } catch {}
          },
          controller.signal,
        );
      } catch {}
      if (controller.signal.aborted) return;
      attempts.current += 1;
      setConnection(attempts.current > 2 ? "offline" : "retrying");
      const delay = Math.min(RETRY_BASE_MS * 2 ** (attempts.current - 1), RETRY_MAX_MS);
      reconnect = setTimeout(connect, delay + Math.random() * 1000);
    };

    void connect();

    return () => {
      controller.abort();
      if (reconnect) clearTimeout(reconnect);
    };
  }, [apply, reopen]);

  // The fallback: read the snapshot when nothing arrived for a while, and every
  // two minutes anyway, only while the app is on screen.
  useEffect(() => {
    let ticks = 0;
    const t = setInterval(() => {
      if (AppState.currentState !== "active") return;
      ticks++;
      if (receivedAt === null || Date.now() - receivedAt > STALE_AFTER_MS || ticks % 8 === 0) refresh();
    }, CHECK_EVERY_MS);
    return () => clearInterval(t);
  }, [refresh, receivedAt]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  return { state, connection, clockOffsetMs, receivedAt, refresh };
}
