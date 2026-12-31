import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MapScreen } from "@/components/MapScreen";
import type { Framing } from "@/components/ParadeMap";
import { setGuest } from "@/lib/account";
import { setLanguage } from "@/lib/i18n";
import { FakeEventSource, json, mockFetch } from "@/test/api";
import { pointAtMetre } from "@onde/core/course";
import { walkingDirectionsUrl } from "@onde/core/directions";
import { SAMPLE_COURSE, SAMPLE_COURSE_API } from "@onde/core/test/course";

// MapLibre needs WebGL: the map only says what it was asked to frame.
vi.mock("next/dynamic", () => ({
  default: () =>
    function FakeMap({ framing }: { framing: Framing | null }) {
      return <div data-testid="map">{framing?.mode ?? "none"}</div>;
    },
}));

const HEAD_M = 400;
const LIVE = {
  paradeId: "d2-1",
  name: "Desfile de Colonias",
  state: "in_progress",
  date: "2027-01-02",
  startTime: "14:00",
  courseId: SAMPLE_COURSE.id,
  positions: {
    head: { post: "head", ...pointAtMetre(SAMPLE_COURSE, HEAD_M), metres: HEAD_M, accuracyM: 10, ts: Date.now() },
  },
  headHistory: [],
  announcements: [],
  serverTs: Date.now(),
};

function show(state: unknown = LIVE) {
  mockFetch((url) => {
    if (url.pathname === "/api/state") return json(state);
    if (url.pathname.startsWith("/api/course")) return json(SAMPLE_COURSE_API);
    if (url.pathname === "/api/businesses") return json({ businesses: [] });
    return json({ error: "No existe." }, 404);
  });
  render(<MapScreen />);
}

beforeEach(() => {
  vi.stubGlobal("EventSource", FakeEventSource);
  localStorage.setItem("sed:home-seen", "1");
  setGuest(true);
  act(() => setLanguage("es"));
});

describe("MapScreen", () => {
  it.each([
    ["the head while the parade is live", LIVE, HEAD_M],
    ["the start of the course when it is not", { ...LIVE, state: "scheduled", positions: {} }, 0],
  ])("links to walking directions to %s", async (_, state, metres) => {
    show(state);
    await screen.findByRole("heading", { name: "Desfile de Colonias" });

    const link = screen.getByRole("link", { name: "Llevame al desfile" });
    expect(link.getAttribute("href")).toBe(walkingDirectionsUrl(pointAtMetre(SAMPLE_COURSE, metres), "google"));
  });

  it("lets an iPhone choose between Apple Maps and Google Maps", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    show();

    const takeMe = await screen.findByRole("button", { name: "Llevame al desfile" });
    expect(screen.queryByRole("link", { name: "Apple Maps" })).toBeNull();
    fireEvent.click(takeMe);

    const head = pointAtMetre(SAMPLE_COURSE, HEAD_M);
    expect(screen.getByRole("link", { name: "Apple Maps" }).getAttribute("href")).toBe(walkingDirectionsUrl(head, "apple"));
    expect(screen.getByRole("link", { name: "Google Maps" }).getAttribute("href")).toBe(walkingDirectionsUrl(head, "google"));
  });

  it("asks for the location with the first 'find me' and centres the map with the next", async () => {
    const watchPosition = vi.fn((_found: PositionCallback) => 1);
    vi.stubGlobal(
      "navigator",
      Object.create(navigator, {
        userAgent: { value: "test" },
        geolocation: { value: { watchPosition, clearWatch: vi.fn() } },
      }),
    );
    show();

    const findMe = await screen.findByRole("button", { name: "Encontrarme" });
    fireEvent.click(findMe);
    expect(watchPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("map").textContent).toBe("none");

    const { lat, lng } = pointAtMetre(SAMPLE_COURSE, 800);
    act(() => watchPosition.mock.calls[0][0]({ coords: { latitude: lat, longitude: lng, accuracy: 10 } } as GeolocationPosition));
    fireEvent.click(findMe);
    expect(screen.getByTestId("map").textContent).toBe("me");
  });

  it("does not call the course provisional", async () => {
    show();
    await screen.findByRole("heading", { name: "Desfile de Colonias" });
    expect(screen.queryByText(/provisional/i)).toBeNull();
  });
});
