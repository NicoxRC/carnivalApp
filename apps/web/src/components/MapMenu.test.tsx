import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MapMenu, type MenuLayer } from "@/components/MapMenu";
import { setLanguage } from "@/lib/i18n";

const LAYERS: MenuLayer[] = [
  { id: "parade", key: "layer.parade", color: "#ff6a1f", active: true },
  { id: "business", key: "layer.businesses", color: "#2fa898", active: false },
];

function show(extra: Partial<Parameters<typeof MapMenu>[0]> = {}) {
  const props = {
    layers: LAYERS,
    crowdActive: false,
    onToggleLayer: vi.fn(),
    onToggleCrowd: vi.fn(),
    onClose: vi.fn(),
    ...extra,
  };
  render(<MapMenu {...props} />);
  return props;
}

describe("MapMenu", () => {
  it("lists every layer as a switch that says whether it is on", () => {
    act(() => setLanguage("es"));
    show({ crowdActive: true });

    expect(screen.getByRole("switch", { name: "Desfile" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("switch", { name: "Comercios" }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("switch", { name: "Gentío" }).getAttribute("aria-checked")).toBe("true");
  });

  it("tells which layer was switched, and the crowd map separately", () => {
    act(() => setLanguage("es"));
    const props = show();

    fireEvent.click(screen.getByRole("switch", { name: "Comercios" }));
    expect(props.onToggleLayer).toHaveBeenCalledWith("business");

    fireEvent.click(screen.getByRole("switch", { name: "Gentío" }));
    expect(props.onToggleCrowd).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape", () => {
    act(() => setLanguage("es"));
    const props = show();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("switches the language and links to the privacy page", () => {
    act(() => setLanguage("es"));
    show();

    expect(screen.getByRole("link", { name: "Qué datos usa la app" }).getAttribute("href")).toBe("/privacy");

    fireEvent.click(screen.getByRole("button", { name: /Idioma/ }));
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Parade" })).toBeTruthy();
  });
});
