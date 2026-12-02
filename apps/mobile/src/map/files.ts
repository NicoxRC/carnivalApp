/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles assets through require() */
import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";

// The base map of Pasto and its label fonts are the web's own files
// (apps/web/public/map), bundled into the app so the map shows with no signal.
// MapLibre reads them from the phone's storage: the tiles from wherever the
// bundle left them, and the fonts copied into the folder layout its glyphs URL
// expects ({fontstack}/{range}.pbf).

const TILES = require("../../../web/public/map/pasto.pmtiles");

const FONTS: Record<string, Record<string, number>> = {
  "Noto Sans Regular": {
    "0-255": require("../../../web/public/map/fonts/Noto Sans Regular/0-255.pbf"),
    "256-511": require("../../../web/public/map/fonts/Noto Sans Regular/256-511.pbf"),
    "8192-8447": require("../../../web/public/map/fonts/Noto Sans Regular/8192-8447.pbf"),
  },
  "Noto Sans Medium": {
    "0-255": require("../../../web/public/map/fonts/Noto Sans Medium/0-255.pbf"),
    "256-511": require("../../../web/public/map/fonts/Noto Sans Medium/256-511.pbf"),
    "8192-8447": require("../../../web/public/map/fonts/Noto Sans Medium/8192-8447.pbf"),
  },
  "Noto Sans Italic": {
    "0-255": require("../../../web/public/map/fonts/Noto Sans Italic/0-255.pbf"),
    "256-511": require("../../../web/public/map/fonts/Noto Sans Italic/256-511.pbf"),
    "8192-8447": require("../../../web/public/map/fonts/Noto Sans Italic/8192-8447.pbf"),
  },
};

export interface MapFiles {
  // `pmtiles://file:///…/pasto.pmtiles`
  tilesUrl: string;
  // `file:///…/fonts/{fontstack}/{range}.pbf`
  glyphsUrl: string;
}

async function localUri(module: number): Promise<string> {
  const asset = await Asset.fromModule(module).downloadAsync();
  if (!asset.localUri) throw new Error(`The map file ${asset.name} has no local copy`);
  return asset.localUri;
}

let prepared: Promise<MapFiles> | null = null;

/** Leaves the map files ready on the phone. Done once per launch; the copies are cheap. */
export function prepareMapFiles(): Promise<MapFiles> {
  prepared ??= (async () => {
    const fonts = new Directory(Paths.document, "map", "fonts");
    for (const [stack, ranges] of Object.entries(FONTS)) {
      const folder = new Directory(fonts, stack);
      folder.create({ intermediates: true, idempotent: true });
      for (const [range, module] of Object.entries(ranges)) {
        new File(await localUri(module)).copy(new File(folder, `${range}.pbf`), { overwrite: true });
      }
    }
    return {
      tilesUrl: `pmtiles://${await localUri(TILES)}`,
      glyphsUrl: `${fonts.uri.replace(/\/?$/, "/")}{fontstack}/{range}.pbf`,
    };
  })();
  // A failure is not remembered: the next screen that asks tries again.
  prepared.catch(() => {
    prepared = null;
  });
  return prepared;
}
