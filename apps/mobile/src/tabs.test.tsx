// Expo Router turns every file in src/app into a route, so the routes are checked from here.
// Each screen has its own tests next to it (src/screens).

import { render, screen } from "@testing-library/react-native";

import { resetAccount } from "@/hooks/use-account";
import { setLanguage } from "@/i18n";
import { json, mockFetch } from "@/test/api";
import { SAMPLE_SCHEDULE } from "@/test/schedule";

import AccountTab from "@/app/(tabs)/account";
import ParadesTab from "@/app/(tabs)/parades";
import TodayTab from "@/app/(tabs)/today";
import Privacy from "@/app/privacy";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn(), push: jest.fn() } }));

beforeEach(() => {
  resetAccount();
  mockFetch((path) => (path === "/api/schedule" ? json(SAMPLE_SCHEDULE) : json({ error: "No existe." }, 404)));
});
afterEach(() => jest.restoreAllMocks());

describe("the routes", () => {
  it.each([
    ["es", "Hoy", "Desfiles"],
    ["en", "Today", "Parades"],
  ] as const)("show the schedule tabs (%s)", async (language, today, parades) => {
    setLanguage(language);
    await render(<TodayTab />);
    expect(screen.getByRole("header", { name: today })).toBeOnTheScreen();
    await render(<ParadesTab />);
    expect(screen.getByRole("header", { name: parades })).toBeOnTheScreen();
  });

  it("show the account tab, with the form when there is no account", async () => {
    setLanguage("es");
    await render(<AccountTab />);
    expect(await screen.findByRole("header", { name: "Creá tu cuenta" })).toBeOnTheScreen();
  });

  it("show the privacy page, whose title is in the header", async () => {
    setLanguage("es");
    await render(<Privacy />);
    expect(screen.getByRole("header", { name: "Tu ubicación" })).toBeOnTheScreen();
  });
});
