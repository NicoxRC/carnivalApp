import { SAMPLE_COURSE } from "@onde/core/test/course";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";

import { setLanguage } from "@/i18n";
import { json, mockFetch, paradeAt } from "@/test/api";
import { SAMPLE_SCHEDULE } from "@/test/schedule";

import { TodayScreen } from "./index";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn(), push: jest.fn() } }));

function backend(schedule: unknown = SAMPLE_SCHEDULE, announcements: unknown[] = []) {
  return mockFetch((path) => {
    if (path === "/api/schedule") return json(schedule);
    if (path === "/api/state") return json({ ...paradeAt(SAMPLE_COURSE, 400), announcements });
    return json({ error: "No existe." }, 404);
  });
}

beforeEach(() => setLanguage("es"));
afterEach(() => jest.restoreAllMocks());

describe("TodayScreen", () => {
  it("highlights the current parade when it is under way, and takes the person to the map", async () => {
    backend();
    await render(<TodayScreen />);

    expect(await screen.findByText("AHORITA · EN VIVO")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Desfile de Colonias" })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Seguilo en el mapa" }));
    expect(router.navigate).toHaveBeenCalledWith("/");
  });

  it("lists today's events and says the schedule is a sample", async () => {
    backend();
    await render(<TodayScreen />);

    expect(await screen.findByText("Concierto en la Plaza")).toBeOnTheScreen();
    expect(screen.getByText("Plaza de Nariño")).toBeOnTheScreen();
    expect(screen.getByText(/Programación de ejemplo, no oficial/)).toBeOnTheScreen();
    // Tomorrow's event is not today's.
    expect(screen.queryByText("Taller de máscaras")).toBeNull();
  });

  it("shows the team's messages", async () => {
    backend(SAMPLE_SCHEDULE, [{ id: "a1", text: "La senda se corta en la calle 18.", level: "alert", createdAt: 1, expiresAt: null }]);
    await render(<TodayScreen />);

    expect(await screen.findByText("La senda se corta en la calle 18.")).toBeOnTheScreen();
  });

  it("offers to try again when the schedule cannot be read", async () => {
    mockFetch(() => {
      throw new TypeError("Network request failed");
    });
    await render(<TodayScreen />);

    expect(await screen.findByRole("alert")).toBeOnTheScreen();

    backend();
    await fireEvent.press(screen.getByRole("button", { name: "Probar otra vez" }));
    expect(await screen.findByText("Concierto en la Plaza")).toBeOnTheScreen();
  });

  it("speaks English", async () => {
    setLanguage("en");
    backend();
    await render(<TodayScreen />);

    expect(await screen.findByText("RIGHT NOW · LIVE")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  });
});
