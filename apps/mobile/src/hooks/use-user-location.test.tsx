import { pointAtMetre } from "@onde/core/course";
import { SAMPLE_COURSE } from "@onde/core/test/course";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";

import { useUserLocation } from "@/hooks/use-user-location";

beforeEach(() => localStorage.clear());

describe("useUserLocation", () => {
  it("projects a spot marked by hand on the course and keeps it for the next launch", async () => {
    const spot = pointAtMetre(SAMPLE_COURSE, 800);
    const first = await renderHook(() => useUserLocation(SAMPLE_COURSE));
    await act(async () => first.result.current.setManual(spot.lat, spot.lng));

    expect(first.result.current.location?.manual).toBe(true);
    expect(first.result.current.location?.projection.metres).toBeCloseTo(800, -1);
    await first.unmount();

    const { result } = await renderHook(() => useUserLocation(SAMPLE_COURSE));
    expect(result.current.location?.projection.metres).toBeCloseTo(800, -1);
  });

  it("says so when the person does not allow the location", async () => {
    const { result } = await renderHook(() => useUserLocation(SAMPLE_COURSE));
    await act(async () => result.current.request());

    await waitFor(() => expect(result.current.permission).toBe("denied"));
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
    expect(result.current.location).toBeNull();
  });
});
