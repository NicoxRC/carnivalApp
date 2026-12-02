import type { Eta } from "@onde/core/eta";
import { act, renderHook } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { Alert } from "react-native";

import { resetProximityAlert, useProximityAlert } from "@/hooks/use-proximity-alert";

const arriving = (minMin: number): Eta => ({
  kind: "arriving",
  minMin,
  maxMin: minMin + 10,
  distanceM: 900,
  speedKmh: 1,
  speedMeasured: true,
  notMovingMin: null,
  tailIn: null,
});

const body = (n: number) => `Le faltan unos ${n} min`;

beforeEach(() => {
  localStorage.clear();
  resetProximityAlert();
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("useProximityAlert", () => {
  it("tells once when the parade gets within the minutes asked for", async () => {
    const { result, rerender } = await renderHook(({ eta }: { eta: Eta }) => useProximityAlert(eta, "Ya viene", body), {
      initialProps: { eta: arriving(30) },
    });
    await act(async () => result.current.enable(10));
    expect(Alert.alert).not.toHaveBeenCalled();

    await rerender({ eta: arriving(10) });
    expect(Alert.alert).toHaveBeenCalledWith("Ya viene", "Le faltan unos 10 min");
    expect(Haptics.notificationAsync).toHaveBeenCalled();
    expect(result.current.alert.mode).toBe("off");
  });

  it("is kept after the app closes, and turned off when the parade already arrived", async () => {
    const first = await renderHook(() => useProximityAlert(arriving(30), "Ya viene", body));
    await act(async () => first.result.current.enable(10));
    await first.unmount();
    expect(localStorage.getItem("onde:proximity-alert")).toContain('"thresholdMin":10');

    resetProximityAlert();
    const { result } = await renderHook(() =>
      useProximityAlert({ kind: "here", distanceM: 50, tailIn: null }, "Ya viene", body),
    );
    expect(result.current.alert.mode).toBe("off");
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});
