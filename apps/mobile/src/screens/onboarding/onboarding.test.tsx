import { fireEvent, render, screen } from "@testing-library/react-native";

import { setLanguage } from "@/i18n";
import { json, mockFetch } from "@/test/api";

import { Onboarding, hasSeenOnboarding } from "./index";

beforeEach(() => {
  setLanguage("es");
  localStorage.clear();
  mockFetch(() => json({ error: "No existe." }, 404));
});
afterEach(() => jest.restoreAllMocks());

describe("Onboarding", () => {
  it("goes from the welcome to how to read the parade to the account, and can finish as a guest", async () => {
    const onDone = jest.fn();
    await render(<Onboarding onDone={onDone} />);

    expect(screen.getByRole("header", { name: "Onde" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));

    expect(screen.getByRole("header", { name: "Así se lee el desfile" })).toBeOnTheScreen();
    expect(screen.getByText(/La cabeza: lo primero que viene/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Siguiente" }));

    expect(screen.getByText("Último paso")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Creá tu cuenta" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Seguir como invitado" }));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(hasSeenOnboarding()).toBe(true);
  });

  it("can be skipped, and then is not shown again", async () => {
    const onDone = jest.fn();
    expect(hasSeenOnboarding()).toBe(false);
    await render(<Onboarding onDone={onDone} />);

    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Saltar" }));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(hasSeenOnboarding()).toBe(true);
  });

  it("goes back", async () => {
    await render(<Onboarding onDone={jest.fn()} />);

    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Atrás" }));

    expect(screen.getByRole("button", { name: "Empezar" })).toBeOnTheScreen();
  });

  it("changes the language from the welcome", async () => {
    await render(<Onboarding onDone={jest.fn()} />);

    await fireEvent.press(screen.getByRole("radio", { name: "English" }));

    expect(screen.getByRole("button", { name: "Start" })).toBeOnTheScreen();
  });

  it("opens the privacy page from the account step", async () => {
    await render(<Onboarding onDone={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Siguiente" }));

    await fireEvent.press(screen.getByRole("link", { name: "Leer qué datos usa la app" }));

    expect(screen.getByRole("header", { name: "Tu cuenta, si creás una" })).toBeOnTheScreen();
  });
});
