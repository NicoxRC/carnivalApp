import type { Eta } from "@onde/core/eta";
import { SAMPLE_COURSE } from "@onde/core/test/course";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { setLanguage } from "@/i18n";
import { paradeAt } from "@/test/api";

import { EtaBar } from "./eta-bar";

const arriving: Eta = {
  kind: "arriving",
  minMin: 35,
  maxMin: 70,
  distanceM: 900,
  speedKmh: 1,
  speedMeasured: true,
  notMovingMin: null,
  tailIn: null,
};

function props(overrides: Partial<ComponentProps<typeof EtaBar>> = {}): ComponentProps<typeof EtaBar> {
  const now = Date.now();
  return {
    course: SAMPLE_COURSE,
    eta: arriving,
    state: paradeAt(SAMPLE_COURSE, 400, now),
    connection: "live",
    now,
    userMetres: 1300,
    alert: { mode: "off" },
    onEnableAlert: jest.fn(),
    onDisableAlert: jest.fn(),
    onRequestLocation: jest.fn(),
    onPickPoint: jest.fn(),
    open: true,
    onToggle: jest.fn(),
    ...overrides,
  };
}

beforeEach(() => setLanguage("es"));

describe("EtaBar", () => {
  it("says in how long the parade arrives and offers to be told", async () => {
    const p = props();
    await render(<EtaBar {...p} />);

    expect(screen.getByText(/El desfile te cae en/)).toBeOnTheScreen();
    expect(screen.getByText("35–70 min")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Avisame cuando esté cerca" }));
    expect(p.onEnableAlert).toHaveBeenCalled();
  });

  it("asks where the person is when it does not know, with both ways to say it", async () => {
    const p = props({ eta: { kind: "no_data", reason: "no_location" }, userMetres: null, open: false });
    await render(<EtaBar {...p} />);

    expect(screen.getByText("¿En qué parte estás?")).toBeOnTheScreen();
    // Never collapsed while it is the way forward.
    expect(screen.queryByRole("button", { name: /el detalle/ })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Usar mi ubicación" }));
    await fireEvent.press(screen.getByRole("button", { name: "Marcar en el mapa" }));
    expect(p.onRequestLocation).toHaveBeenCalled();
    expect(p.onPickPoint).toHaveBeenCalled();
  });

  it("shows the alert already set, and lets it be removed", async () => {
    const p = props({ alert: { mode: "local", thresholdMin: 10 } });
    await render(<EtaBar {...p} />);

    expect(screen.getByText(/Te aviso cuando le falten unos 10 min/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Avisame cuando esté cerca" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Quitar aviso" }));
    expect(p.onDisableAlert).toHaveBeenCalled();
  });
});
