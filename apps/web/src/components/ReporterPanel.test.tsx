import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ReporterPanel } from "@/components/ReporterPanel";
import { json, logIn, mockFetch } from "@/test/api";

let gpsFix: ((position: GeolocationPosition) => void) | null = null;

function setUp(user: object) {
  const me = { ...logIn(), ...user };
  return mockFetch(({ pathname }) => {
    if (pathname === "/api/auth/me") return json(me);
    if (pathname === "/api/positions") return json({ saved: 1, discarded: 0, waiting: false, serverTs: Date.now() });
    return json({ error: "No existe." }, 404);
  });
}

const start = () => screen.getByRole("button", { name: "Empezar a reportar" }) as HTMLButtonElement;

describe("ReporterPanel", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition: (ok: (position: GeolocationPosition) => void) => {
          gpsFix = ok;
          return 1;
        },
        clearWatch: () => undefined,
      },
    });
  });

  it("lets an admin without a post pick one, and sends it", async () => {
    const calls = setUp({ permissions: ["positions:any", "positions:own"] });
    render(<ReporterPanel />);

    const tail = await screen.findByRole("radio", { name: "Cola" });
    expect(screen.getByText(/el desfile salta de un lado a otro/)).toBeTruthy();
    expect(start().disabled).toBe(true);

    fireEvent.click(tail);
    fireEvent.click(start());
    act(() => gpsFix?.({ coords: { latitude: 1.21, longitude: -77.28, accuracy: 8 } } as GeolocationPosition));

    await waitFor(() =>
      expect(calls.find((c) => c.path === "/api/positions")?.body).toEqual([expect.objectContaining({ post: "tail" })]),
    );
  });

  it("keeps a reporter on their own post", async () => {
    setUp({ permissions: ["positions:own"], post: "head" });
    render(<ReporterPanel />);

    expect(await screen.findByText("Cabeza")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(start().disabled).toBe(false);
  });

  it("does not let anyone else report", async () => {
    setUp({ permissions: ["photos:moderate"] });
    render(<ReporterPanel />);

    expect(await screen.findByText("Tu usuario no tiene un puesto asignado")).toBeTruthy();
  });
});
