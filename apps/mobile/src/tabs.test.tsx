// Expo Router turns every file in src/app into a route, so the tabs are tested from here.

import { render, screen } from "@testing-library/react-native";
import type { ComponentType } from "react";

import { setLanguage } from "@/i18n";

import AccountTab from "@/app/(tabs)/account";
import MapTab from "@/app/(tabs)/index";
import ParadesTab from "@/app/(tabs)/parades";
import TodayTab from "@/app/(tabs)/today";

const TABS: [ComponentType, string, string][] = [
  [MapTab, "Mapa", "Map"],
  [TodayTab, "Hoy", "Today"],
  [ParadesTab, "Desfiles", "Parades"],
  [AccountTab, "Cuenta", "Account"],
];

describe("the tabs", () => {
  it.each(TABS)("renders its title in Spanish (%#)", async (Tab, es) => {
    setLanguage("es");
    await render(<Tab />);
    expect(screen.getByRole("header", { name: es })).toBeOnTheScreen();
  });

  it.each(TABS)("renders its title in English (%#)", async (Tab, _es, en) => {
    setLanguage("en");
    await render(<Tab />);
    expect(screen.getByRole("header", { name: en })).toBeOnTheScreen();
  });
});
