import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Onboarding } from "@/components/Onboarding";
import { setLanguage } from "@/lib/i18n";

function show() {
  const props = {
    paradeName: "Desfile de Años Viejos",
    onRequestLocation: vi.fn(),
    onFinish: vi.fn(),
    onSkip: vi.fn(),
  };
  render(<Onboarding {...props} />);
  return props;
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

function goToAlerts() {
  click("Empezar");
  click("Siguiente");
  click("Siguiente");
  click("Prefiero marcarlo en el mapa");
  click("Siguiente");
}

describe("Onboarding", () => {
  const requestPermission = vi.fn();

  beforeEach(() => {
    act(() => setLanguage("es"));
    requestPermission.mockResolvedValue("granted");
    vi.stubGlobal("Notification", { permission: "default", requestPermission });
  });

  it("goes through the five screens, and back", () => {
    show();
    expect(screen.getByRole("heading", { name: "Onde" })).toBeTruthy();

    click("Empezar");
    expect(screen.getByRole("heading", { name: "Probalo vos" })).toBeTruthy();
    click("Siguiente");
    expect(screen.getByRole("heading", { name: "¿Qué te interesa?" })).toBeTruthy();
    click("Siguiente");
    expect(screen.getByRole("heading", { name: "¿Dónde vas a esperar?" })).toBeTruthy();
    click("Prefiero marcarlo en el mapa");
    click("Siguiente");
    expect(screen.getByRole("heading", { name: "¿Te avisamos cuando esté cerca?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeTruthy();

    click("Atrás");
    expect(screen.getByRole("heading", { name: "¿Dónde vas a esperar?" })).toBeTruthy();
  });

  it("can be skipped from any screen after the welcome, without answering anything", () => {
    const props = show();
    click("Empezar");
    click("Saltar");

    expect(props.onSkip).toHaveBeenCalledTimes(1);
    expect(props.onFinish).not.toHaveBeenCalled();
    expect(props.onRequestLocation).not.toHaveBeenCalled();
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("switches the language from the welcome screen", () => {
    show();
    click("English");
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });

  it("explains each point of the practice when it is tapped", () => {
    show();
    click("Empezar");

    expect(screen.getByText("Tocá un punto para saber qué es.")).toBeTruthy();
    click(/Cabeza/);
    expect(screen.getByText(/lo primero que viene/)).toBeTruthy();
    click(/Cola/);
    expect(screen.getByText(/lo último/)).toBeTruthy();
  });

  it("changes the practice's ETA when the dot is moved, with a range and not an exact minute", () => {
    show();
    click("Empezar");

    const headline = () => screen.getByText(/El desfile te cae en/).parentElement?.textContent ?? "";
    const before = headline();
    expect(before).toMatch(/\d+–\d+ min/);

    fireEvent.change(screen.getByRole("slider"), { target: { value: "95" } });
    expect(headline()).not.toBe(before);
    expect(headline()).toMatch(/\d+–\d+ min/);
  });

  it("counts the interests as they are chosen", () => {
    show();
    click("Empezar");
    click("Siguiente");

    expect(screen.getByText("Elegiste 1 de 4")).toBeTruthy();
    click(/Dónde comer y tomar/);
    click(/Dónde hay menos gente/);
    expect(screen.getByText("Elegiste 3 de 4")).toBeTruthy();
    click(/Dónde comer y tomar/);
    expect(screen.getByText("Elegiste 2 de 4")).toBeTruthy();
  });

  it("asks for the location only when 'use my location' is pressed", () => {
    const props = show();
    click("Empezar");
    click("Siguiente");
    click("Siguiente");
    expect(props.onRequestLocation).not.toHaveBeenCalled();

    click("Usar mi ubicación");
    expect(props.onRequestLocation).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Aceptá el permiso del celular/)).toBeTruthy();
    // The two answers are replaced by the way forward.
    expect(screen.queryByRole("button", { name: "Prefiero marcarlo en el mapa" })).toBeNull();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeTruthy();
  });

  it("hands over what was chosen, and keeps the alert for when the user is located", async () => {
    const props = show();
    click("Empezar");
    click("Siguiente");
    click(/Dónde comer y tomar/);
    click(/Dónde hay menos gente/);
    click("Siguiente");
    click("Usar mi ubicación");
    click("Siguiente");
    click("15 min antes");
    click("Siguiente");

    await waitFor(() => expect(props.onFinish).toHaveBeenCalledTimes(1));
    expect(props.onFinish).toHaveBeenCalledWith({ layers: ["parade", "business"], crowd: true, location: "gps", alertMinutes: 15 });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem("sed:alert-wanted") ?? "null")).toEqual({ minutes: 15 });
  });

  it("does not keep the alert when the notification permission is refused, and still finishes", async () => {
    requestPermission.mockResolvedValue("denied");
    const props = show();
    goToAlerts();
    click("Siguiente");

    await waitFor(() => expect(props.onFinish).toHaveBeenCalledTimes(1));
    expect(props.onFinish).toHaveBeenCalledWith({ layers: ["parade"], crowd: false, location: "manual", alertMinutes: 10 });
    expect(localStorage.getItem("sed:alert-wanted")).toBeNull();
  });

  it("does not ask for notifications when the alert is switched off", async () => {
    const props = show();
    goToAlerts();
    fireEvent.click(screen.getByRole("switch", { name: "Avisarme" }));
    click("Siguiente");

    await waitFor(() => expect(props.onFinish).toHaveBeenCalledTimes(1));
    expect(requestPermission).not.toHaveBeenCalled();
    expect(localStorage.getItem("sed:alert-wanted")).toBeNull();
  });
});
