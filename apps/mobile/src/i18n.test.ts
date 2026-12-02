import { getLocales, type Locale } from "expo-localization";

import { deviceLanguage } from "@/i18n";

jest.mock("expo-localization", () => ({ getLocales: jest.fn() }));

function phoneIn(languageCode: string) {
  jest.mocked(getLocales).mockReturnValue([{ languageCode } as Locale]);
}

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
