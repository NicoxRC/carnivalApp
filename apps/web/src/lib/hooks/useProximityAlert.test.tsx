import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Eta } from "@onde/core/eta";
import { useProximityAlert } from "@/lib/hooks/useProximityAlert";
import { saveWantedAlert } from "@/lib/onboarding";

const ARRIVING: Eta = {
  kind: "arriving",
  minMin: 30,
  maxMin: 50,
  distanceM: 900,
  speedKmh: 1.5,
  speedMeasured: true,
  notMovingMin: null,
  tailIn: null,
};

const NOT_STARTED: Eta = { kind: "no_data", reason: "no_report" };

function hook(eta: Eta, userMetres: number | null) {
  return renderHook(() => useProximityAlert(eta, "Title", (n) => `in ${n}`, userMetres));
}

describe("useProximityAlert: the alert asked for in the onboarding", () => {
  const requestPermission = vi.fn();

  beforeEach(() => {
    requestPermission.mockResolvedValue("granted");
    vi.stubGlobal("Notification", { permission: "granted", requestPermission });
  });

  it("is armed with the chosen minutes once the user is located and the parade is coming", async () => {
    saveWantedAlert(15);
    const { result } = hook(ARRIVING, 1800);

    await waitFor(() => expect(result.current.alert).toEqual({ mode: "local", thresholdMin: 15 }));
    // jsdom has no push, so it falls back to the local alert; the 15 is what matters.
  });

  it("waits: nothing is armed without a location, or before the parade has started", () => {
    saveWantedAlert(10);

    hook(ARRIVING, null);
    expect(localStorage.getItem("sed:alert-wanted")).not.toBeNull();

    hook(NOT_STARTED, 1800);
    expect(localStorage.getItem("sed:alert-wanted")).not.toBeNull();
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("does nothing when nobody asked for an alert", () => {
    const { result } = hook(ARRIVING, 1800);

    expect(result.current.alert).toEqual({ mode: "off" });
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("is armed only once: the request is forgotten as it is used", async () => {
    saveWantedAlert(5);
    const first = hook(ARRIVING, 1800);
    await waitFor(() => expect(first.result.current.alert.mode).toBe("local"));
    first.unmount();
    localStorage.removeItem("sed:proximity-alert");

    hook(ARRIVING, 1800);
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });
});
