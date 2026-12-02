import { renderHook } from "@testing-library/react-native";
import { getLocales, type Locale } from "expo-localization";

import { deviceLanguage, resetLanguage, setLanguage, useLanguage } from "@/i18n";

jest.mock("expo-localization", () => ({ getLocales: jest.fn() }));

function phoneIn(languageCode: string) {
  jest.mocked(getLocales).mockReturnValue([{ languageCode } as Locale]);
}

beforeEach(() => {
  localStorage.clear();
  resetLanguage();
});

describe("deviceLanguage", () => {
  it("is Spanish on a phone in Spanish", () => {
    phoneIn("es");
    expect(deviceLanguage()).toBe("es");
  });

  it("is English on a phone in any other language", () => {
    phoneIn("fr");
    expect(deviceLanguage()).toBe("en");
  });
});

describe("the chosen language", () => {
  it("follows the phone until the person picks one", async () => {
    phoneIn("es");
    const { result } = await renderHook(() => useLanguage());
    expect(result.current.language).toBe("es");
  });

  it("is still there after the app closes and opens again", async () => {
    phoneIn("es");
    setLanguage("en");

    // A new launch: nothing in memory, the phone in Spanish.
    resetLanguage();
    const { result } = await renderHook(() => useLanguage());
    expect(result.current.language).toBe("en");
    expect(result.current.t("nav.today")).toBe("Today");
  });
});
