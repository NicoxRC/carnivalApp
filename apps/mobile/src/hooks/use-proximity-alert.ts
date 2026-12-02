import type { Eta } from "@onde/core/eta";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Alert } from "react-native";

import { readStored, writeStored } from "@/storage";

// "Tell me when the parade is close", while the app is open. With the app
// closed it needs push notifications, which the app does not have yet.

export type AlertState = { mode: "off" } | { mode: "local"; thresholdMin: number };

const KEY = "onde:proximity-alert";
export const ALERT_THRESHOLD_MIN = 10;
const OFF: AlertState = { mode: "off" };

const isArmed = (v: unknown): v is { mode: "local"; thresholdMin: number } =>
  typeof v === "object" &&
  v !== null &&
  (v as { mode?: unknown }).mode === "local" &&
  typeof (v as { thresholdMin?: unknown }).thresholdMin === "number";

// The alert outlives the screen: it is kept on the phone and shared here.
let current: AlertState | null = null;
const listeners = new Set<() => void>();

function read(): AlertState {
  return (current ??= readStored(KEY, isArmed) ?? OFF);
}

function save(next: AlertState) {
  current = next;
  writeStored(KEY, next.mode === "off" ? null : next);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** For the tests: forget the alert, as if the app had just been installed. */
export function resetProximityAlert() {
  current = null;
}

export const enableAlert = (thresholdMin: number = ALERT_THRESHOLD_MIN) => save({ mode: "local", thresholdMin });
export const disableAlert = () => save(OFF);

export function useProximityAlert(eta: Eta, title: string, body: (min: number) => string) {
  const alert = useSyncExternalStore(subscribe, read);
  const bodyRef = useRef(body);
  useEffect(() => {
    bodyRef.current = body;
  }, [body]);

  const minMin = eta.kind === "arriving" ? eta.minMin : null;
  const arrived = eta.kind === "here" || eta.kind === "passed";
  useEffect(() => {
    if (alert.mode !== "local") return;
    // It arrived without the alert firing (the app was closed): nothing left to tell.
    if (arrived) return disableAlert();
    if (minMin === null || minMin > alert.thresholdMin) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(title, bodyRef.current(Math.max(minMin, 5)));
    // One alert per request.
    disableAlert();
  }, [alert, minMin, arrived, title]);

  return { alert, enable: enableAlert, disable: disableAlert };
}
