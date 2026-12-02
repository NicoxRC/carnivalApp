import type { StyleSpecification } from "@maplibre/maplibre-react-native";
import baseLayers from "@onde/core/map-style.json";

import type { MapFiles } from "@/map/files";

// The bounds of the tiles: the map does not go further than Pasto.
export const TILES_BOUNDS: [number, number, number, number] = [-77.33, 1.16, -77.23, 1.26];

export const ZOOM_MIN = 12;
export const ZOOM_MAX = 19;

/** The base map: the same layers and colours as the web, read from the phone. */
export function mapStyle({ tilesUrl, glyphsUrl }: MapFiles): StyleSpecification {
  return {
    version: 8,
    glyphs: glyphsUrl,
    sources: {
      protomaps: {
        type: "vector",
        url: tilesUrl,
        attribution: "© Protomaps © OpenStreetMap",
      },
    },
    layers: baseLayers as StyleSpecification["layers"],
  };
}
