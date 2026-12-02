import { fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { Alert } from "react-native";

import { forgetAccount } from "@/api/account";
import { resetAccount } from "@/hooks/use-account";
import { setLanguage } from "@/i18n";
import { json, mockFetch } from "@/test/api";

import { AccountScreen } from "./index";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn(), push: jest.fn() } }));

const ANA = {
  id: "a1",
  name: "Ana",
  phone: "+573001234567",
  preferences: { alertMinutes: null, layers: ["parade"], crowd: false },
};
const SESSION = { token: "t0k3n", expiresAt: Date.now() + 86_400_000, account: ANA };

beforeEach(async () => {
  setLanguage("es");
  resetAccount();
  localStorage.clear();
  await forgetAccount();
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());

async function signUpAna() {
  const calls = mockFetch((path) => {
    if (path === "/api/accounts") return json(SESSION, 201);
    if (path === "/api/accounts/me") return json(ANA);
    return json({ error: "No existe." }, 404);
  });
  await render(<AccountScreen />);

  await fireEvent.changeText(await screen.findByLabelText("Nombre"), "Ana");
  await fireEvent.changeText(screen.getByLabelText("Número de celular"), "300 123 4567");
  await fireEvent.changeText(screen.getByLabelText("Contraseña"), "carnaval2027");
  await fireEvent.press(screen.getByRole("checkbox", { name: "Acepto cómo se usan mis datos." }));
  await fireEvent.press(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(await screen.findByRole("header", { name: "Hola, Ana" })).toBeOnTheScreen();
  return calls;
}

describe("AccountScreen", () => {
  it("creates an account and keeps the session in the secure storage", async () => {
    const calls = await signUpAna();

    const sent = calls.find((c) => c.path === "/api/accounts");
    expect(sent?.body).toMatchObject({ name: "Ana", phone: "+573001234567", password: "carnaval2027", acceptsPrivacy: true });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("onde.account", expect.stringContaining("t0k3n"));
    expect(screen.getByText("+573001234567")).toBeOnTheScreen();
  });

  it("does not let an account be created until everything is filled in and accepted", async () => {
    mockFetch(() => json({ error: "No existe." }, 404));
    await render(<AccountScreen />);

    await fireEvent.changeText(await screen.findByLabelText("Nombre"), "Ana");
    await fireEvent.changeText(screen.getByLabelText("Número de celular"), "300 123 4567");
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "corta");

    expect(screen.getByText("Faltan 5 caracteres")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeDisabled();
  });

  it("logs out", async () => {
    await signUpAna();

    await fireEvent.press(screen.getByRole("button", { name: "Salir de la cuenta" }));

    expect(await screen.findByRole("header", { name: "Creá tu cuenta" })).toBeOnTheScreen();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith("onde.account");
  });

  it("logs in, and says so when the number or the password is wrong", async () => {
    mockFetch((path, init) => {
      if (path !== "/api/accounts/login") return json({ error: "No existe." }, 404);
      const { password } = JSON.parse(String(init.body)) as { password: string };
      return password === "carnaval2027" ? json(SESSION) : json({ error: "Número o contraseña incorrectos." }, 401);
    });
    await render(<AccountScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Entrá" }));
    await fireEvent.changeText(screen.getByLabelText("Número de celular"), "3001234567");
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "otra-clave");
    await fireEvent.press(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Número o contraseña incorrectos.")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "carnaval2027");
    await fireEvent.press(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("header", { name: "Hola, Ana" })).toBeOnTheScreen();
  });

  it("deletes the account after confirming", async () => {
    const calls = await signUpAna();
    jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      void buttons?.find((b) => b.style === "destructive")?.onPress?.();
    });

    await fireEvent.press(screen.getByRole("button", { name: "Borrar mi cuenta" }));

    expect(await screen.findByRole("header", { name: "Creá tu cuenta" })).toBeOnTheScreen();
    expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/accounts/me")).toBe(true);
  });

  it("changes the language and keeps the choice on the phone", async () => {
    mockFetch(() => json({ error: "No existe." }, 404));
    await render(<AccountScreen />);

    await fireEvent.press(await screen.findByRole("radio", { name: "English" }));
    expect(await screen.findByRole("header", { name: "Create your account" })).toBeOnTheScreen();

    expect(localStorage.getItem("onde:language")).toBe('"en"');
  });
});
