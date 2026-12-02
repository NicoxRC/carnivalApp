import { fireEvent, render, screen } from "@testing-library/react-native";

import { setLanguage } from "@/i18n";
import { json, mockFetch } from "@/test/api";
import { SAMPLE_SCHEDULE } from "@/test/schedule";

import { ParadesScreen } from "./index";

function backend() {
  return mockFetch((path) => {
    if (path === "/api/schedule") return json(SAMPLE_SCHEDULE);
    if (path === "/api/parades/d2-1/progress") {
      return json({ passes: [{ waypointId: "w1", name: "Iglesia de Cristo Rey", metres: 0, ts: null }] });
    }
    return json({ error: "No existe." }, 404);
  });
}

beforeEach(() => setLanguage("es"));
afterEach(() => jest.restoreAllMocks());

describe("ParadesScreen", () => {
  it("opens on today and shows its parades and events, in order", async () => {
    backend();
    await render(<ParadesScreen />);

    expect(await screen.findByText("Desfile de Colonias")).toBeOnTheScreen();
    expect(screen.getByText("Concierto en la Plaza")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "2 de enero", selected: true })).toBeOnTheScreen();
    expect(screen.getByText(/En curso/)).toBeOnTheScreen();
  });

  it("changes day", async () => {
    backend();
    await render(<ParadesScreen />);

    await fireEvent.press(await screen.findByRole("tab", { name: "3 de enero" }));

    expect(screen.getByText("Desfile de la Familia Castañeda")).toBeOnTheScreen();
    expect(screen.getByText("Taller de máscaras")).toBeOnTheScreen();
    expect(screen.queryByText("Desfile de Colonias")).toBeNull();
  });

  it("shows where a parade under way has passed, when asked", async () => {
    const calls = backend();
    await render(<ParadesScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Por dónde pasó" }));

    expect(await screen.findByText("Iglesia de Cristo Rey")).toBeOnTheScreen();
    expect(screen.getByText("todavía no")).toBeOnTheScreen();
    expect(calls.some((c) => c.path === "/api/parades/d2-1/progress")).toBe(true);
  });
});
