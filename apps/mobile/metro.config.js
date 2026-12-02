// @ts-check
const path = require("node:path");

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// @onde/core is linked from ../../packages/core (shared with the web): Metro has
// to watch it to bundle it and to reload when it changes.
config.watchFolders = [
  path.resolve(__dirname, "../../packages/core"),
  // The base map and its label fonts are the web's own files: one copy for both.
  path.resolve(__dirname, "../web/public/map"),
];
// Its files sit outside this folder: what the bundler adds to them (Babel's
// helpers, React Native) is found in the app's node_modules.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

// The map files travel inside the app like any image.
config.resolver.assetExts.push("pmtiles", "pbf");

module.exports = config;
