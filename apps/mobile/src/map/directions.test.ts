import { walkingDirectionsUrl } from "@onde/core/directions";
import { Linking, Platform } from "react-native";

import app from "../../app.json";
import { openWalkingDirections } from "./directions";

const TO = { lat: 1.2136, lng: -77.2811 };

let openURL: jest.SpyInstance;
beforeEach(() => {
  // React Native's preset already mocks Linking, and its calls pile up between tests.
  jest.clearAllMocks();
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
});
afterEach(() => jest.restoreAllMocks());

describe("openWalkingDirections", () => {
  it("uses Google Maps on an iPhone that has it", async () => {
    const canOpenURL = jest.spyOn(Linking, "canOpenURL").mockResolvedValue(true);
    await openWalkingDirections(TO);

    expect(canOpenURL).toHaveBeenCalledWith("comgooglemaps://");
    expect(openURL).toHaveBeenCalledWith(walkingDirectionsUrl(TO, "google"));
  });

  it("uses Apple Maps on an iPhone without Google Maps, or when iOS does not say", async () => {
    jest.spyOn(Linking, "canOpenURL").mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("Not declared"));
    await openWalkingDirections(TO);
    await openWalkingDirections(TO);

    expect(openURL.mock.calls).toEqual([[walkingDirectionsUrl(TO, "apple")], [walkingDirectionsUrl(TO, "apple")]]);
  });

  it("uses Google Maps on Android without asking", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const canOpenURL = jest.spyOn(Linking, "canOpenURL");
    await openWalkingDirections(TO);

    expect(canOpenURL).not.toHaveBeenCalled();
    expect(openURL).toHaveBeenCalledWith(walkingDirectionsUrl(TO, "google"));
  });

  it("declares the scheme it asks iOS about", () => {
    expect(app.expo.ios.infoPlist.LSApplicationQueriesSchemes).toContain("comgooglemaps");
  });
});
