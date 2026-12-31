import { pointAtMetre } from "@onde/core/course";
import { walkingDirectionsUrl } from "@onde/core/directions";
import { SAMPLE_COURSE } from "@onde/core/test/course";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { Linking } from "react-native";

import { resetCourse } from "@/hooks/use-course";
import { setLanguage } from "@/i18n";
import { json, mockFetch, paradeAt, SAMPLE_COURSE_API } from "@/test/api";

import { MapScreen } from "./index";

// As in the development build, where MapLibre exists.
jest.mock("expo", () => ({ ...jest.requireActual("expo"), isRunningInExpoGo: () => false }));
jest.mock("@/api/sse", () => ({ readEventStream: jest.fn(() => new Promise(() => undefined)) }));
jest.mock("@/map/files", () => ({
  prepareMapFiles: jest.fn(() =>
    Promise.resolve({ tilesUrl: "pmtiles://file:///pasto.pmtiles", glyphsUrl: "file:///fonts/{fontstack}/{range}.pbf" }),
  ),
}));

const TASCA = {
  id: "b1",
  name: "Tasca La 27",
  category: "tasca",
  description: "Hervido y empanadas.",
  address: "Calle 18 # 27-10",
  hours: "10:00 – 22:00",
  lat: SAMPLE_COURSE.waypoints[1].lat,
  lng: SAMPLE_COURSE.waypoints[1].lng,
  plan: null,
  offer: null,
  offerTiming: "always",
  menu: [],
  whatsapp: null,
  link: null,
  visible: true,
};

function backend(state: unknown = paradeAt(SAMPLE_COURSE, 400)) {
  return mockFetch((path) => {
    if (path === "/api/state") return json(state);
    if (path === "/api/course") return json(SAMPLE_COURSE_API);
    if (path === "/api/businesses") return json({ businesses: [TASCA] });
    return json({ ok: true });
  });
}

beforeEach(() => {
  setLanguage("es");
  resetCourse();
  localStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

describe("MapScreen", () => {
  it("shows the current parade and asks where the person is", async () => {
    backend();
    await render(<MapScreen />);

    expect(await screen.findByText("Desfile de Colonias")).toBeOnTheScreen();
    expect(screen.getByLabelText("Mapa del desfile")).toBeOnTheScreen();
    expect(screen.getByLabelText("Cabeza")).toBeOnTheScreen();
    expect(screen.getByText("¿En qué parte estás?")).toBeOnTheScreen();
  });

  it("turns on the businesses from the menu and opens a business's card", async () => {
    const calls = backend();
    await render(<MapScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Menú" }));
    await fireEvent.press(screen.getByRole("switch", { name: "Comercios" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Tasca La 27" }));

    expect(await screen.findByText("Hervido y empanadas.")).toBeOnTheScreen();
    await waitFor(() =>
      expect(calls).toContainEqual({ method: "POST", path: "/api/businesses/event", body: { id: "b1", type: "card" } }),
    );
  });

  it("waits for a tap on the map after 'mark on the map'", async () => {
    backend();
    await render(<MapScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Marcar en el mapa" }));
    expect(screen.getByText(/Tocá en el mapa dónde vas a esperar el desfile/)).toBeOnTheScreen();
  });

  it.each([
    ["the head while the parade is live", {}, 400],
    ["the start of the course when it is not", { state: "scheduled", positions: {} }, 0],
  ])("opens walking directions to %s", async (_, changes, metres) => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    jest.spyOn(Linking, "canOpenURL").mockResolvedValue(false);
    backend({ ...paradeAt(SAMPLE_COURSE, 400), ...changes });
    await render(<MapScreen />);
    await screen.findByText("Desfile de Colonias");

    await fireEvent.press(screen.getByRole("button", { name: "Llevame al desfile" }));
    // Jest runs as an iPhone, here without Google Maps.
    await waitFor(() =>
      expect(openURL).toHaveBeenCalledWith(walkingDirectionsUrl(pointAtMetre(SAMPLE_COURSE, metres), "apple")),
    );
  });

  it("asks for the location with 'find me'", async () => {
    backend();
    await render(<MapScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Encontrarme" }));
    await waitFor(() => expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1));
  });

  it("does not call the course provisional", async () => {
    backend();
    await render(<MapScreen />);

    expect(await screen.findByText("Desfile de Colonias")).toBeOnTheScreen();
    expect(screen.queryByText(/provisional/i)).toBeNull();
  });

  it("offers to retry when the course cannot be read", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new TypeError("Network request failed"));
    await render(<MapScreen />);

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeOnTheScreen();
  });
});
