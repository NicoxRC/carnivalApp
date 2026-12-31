import { walkingDirectionsUrl, type Destination } from "@onde/core/directions";
import { Linking, Platform } from "react-native";

/**
 * Opens walking directions in Google Maps, or in Apple Maps on an iPhone
 * without Google Maps. Google Maps goes first because having it on an iPhone
 * is a choice, and Apple Maps can be deleted.
 *
 * iOS only answers for the schemes in `LSApplicationQueriesSchemes`
 * (app.json); for any other, as in Expo Go, `canOpenURL` may reject.
 */
export async function openWalkingDirections(to: Destination): Promise<void> {
  const google = Platform.OS !== "ios" || (await Linking.canOpenURL("comgooglemaps://").catch(() => false));
  await Linking.openURL(walkingDirectionsUrl(to, google ? "google" : "apple"));
}
