import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountScreen, type AccountMode } from "@/components/AccountScreen";
import type { Preferences } from "@onde/core/api/accounts";
import { setLanguage } from "@/lib/i18n";
import { json, mockFetch } from "@/test/api";

const PREFERENCES: Preferences = { alertMinutes: 15, layers: ["parade", "stage"], crowd: false };
const ACCOUNT = { id: "a1", name: "Camila Rosero", phone: "+573001234567", preferences: PREFERENCES };

function show(initialMode: AccountMode = "signup") {
  const props = {
    initialMode,
    firstRun: initialMode === "signup",
    preferences: PREFERENCES,
    onBack: vi.fn(),
    onDone: vi.fn(),
    onGuest: vi.fn(),
  };
  render(<AccountScreen {...props} />);
  return props;
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const createButton = () => screen.getByRole("button", { name: "Crear cuenta" }) as HTMLButtonElement;

describe("AccountScreen", () => {
  beforeEach(() => {
    act(() => setLanguage("es"));
  });

  it("creates the account with what the onboarding chose, and keeps the session", async () => {
    const calls = mockFetch(() => json({ token: "jwt", expiresAt: Date.now() + 60_000, account: ACCOUNT }, 201));
    const props = show();
    expect(screen.getByText("Último paso")).toBeTruthy();

    type("Nombre", " Camila Rosero ");
    type("Número de celular", "300 123 4567");
    type("Contraseña", "short");
    expect(screen.getByText("Faltan 5 caracteres")).toBeTruthy();
    type("Contraseña", "a long password");
    expect(screen.getByText("Contraseña lista")).toBeTruthy();
    // Not without accepting how the data is used.
    expect(createButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(createButton());

    await waitFor(() => expect(props.onDone).toHaveBeenCalledWith(ACCOUNT, "signup"));
    expect(calls[0]).toMatchObject({
      method: "POST",
      path: "/api/accounts",
      body: { name: "Camila Rosero", phone: "+573001234567", password: "a long password", acceptsPrivacy: true, preferences: PREFERENCES },
    });
    expect(JSON.parse(localStorage.getItem("sed:account") ?? "{}").token).toBe("jwt");
  });

  it("says when the number is not one, once the field is left", () => {
    show();
    type("Número de celular", "300123");
    expect(screen.queryByText("Revisá el número: falta algo.")).toBeNull();
    fireEvent.blur(screen.getByLabelText("Número de celular"));
    expect(screen.getByText("Revisá el número: falta algo.")).toBeTruthy();
    expect(screen.getByLabelText("Número de celular").getAttribute("aria-invalid")).toBe("true");
  });

  it("logs in, and tells a wrong password from no connection", async () => {
    mockFetch(() => json({ error: "Número o contraseña incorrectos." }, 401));
    const props = show("login");
    expect(screen.getByRole("heading", { name: "Qué bueno verte de nuevo" })).toBeTruthy();

    type("Número de celular", "3001234567");
    type("Contraseña", "wrong one");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Número o contraseña incorrectos.");

    mockFetch(() => Promise.reject(new TypeError("offline")));
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Sin conexión. Intentá otra vez cuando tengas señal."),
    );

    mockFetch(() => json({ token: "jwt", expiresAt: Date.now() + 60_000, account: ACCOUNT }));
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(props.onDone).toHaveBeenCalledWith(ACCOUNT, "login"));
  });

  it("goes between creating and logging in, and lets a guest through", () => {
    const props = show();
    fireEvent.click(screen.getByRole("button", { name: "Entrá" }));
    expect(screen.getByRole("heading", { name: "Qué bueno verte de nuevo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Creala" }));
    expect(screen.getByRole("heading", { name: "Creá tu cuenta" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Seguir como invitado" }));
    expect(props.onGuest).toHaveBeenCalledTimes(1);
  });

  it("shows the password only when asked", () => {
    show("login");
    const input = screen.getByLabelText("Contraseña") as HTMLInputElement;
    expect(input.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(input.type).toBe("text");
  });

  it("changes the language right from the screen", () => {
    show("login");
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByRole("heading", { name: "Good to see you again" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue as a guest" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "ES" }));
    expect(screen.getByRole("heading", { name: "Qué bueno verte de nuevo" })).toBeTruthy();
  });
});
