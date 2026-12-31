// The tests never call the backend (fetch is replaced), but the client needs
// an address to build URLs.
process.env.EXPO_PUBLIC_API_URL ??= "https://api.example.test";

// Native modules have no implementation under Jest: each is replaced by the
// smallest stand-in that lets the screens render.

// localStorage from expo-sqlite: in memory.
jest.mock("expo-sqlite/localStorage/install", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
});

// The phone's secure storage (Keychain / Keystore): in memory.
jest.mock("expo-secure-store", () => {
  const store = new Map();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 2,
    getItemAsync: jest.fn((k) => Promise.resolve(store.has(k) ? store.get(k) : null)),
    setItemAsync: jest.fn((k, v) => Promise.resolve(void store.set(k, String(v)))),
    deleteItemAsync: jest.fn((k) => Promise.resolve(void store.delete(k))),
  };
});

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false })),
  watchPositionAsync: jest.fn(() => Promise.resolve({ remove: jest.fn() })),
  hasStartedLocationUpdatesAsync: jest.fn(() => Promise.resolve(false)),
  startLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
  stopLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
  Accuracy: { High: 4, Highest: 5 },
  ActivityType: { Fitness: 3 },
}));

// Background tasks: a test runs one by taking what was given to `defineTask`.
jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }));

// MapLibre: the map is a plain view and its markers are their children, so a
// test can find a marker the way a person sees it.
jest.mock("@maplibre/maplibre-react-native", () => {
  const React = require("react");
  const { View } = require("react-native");
  const Passthrough = ({ children }) => React.createElement(React.Fragment, null, children);
  return {
    Map: ({ children, accessibilityLabel }) => React.createElement(View, { accessibilityLabel }, children),
    Camera: React.forwardRef(() => null),
    GeoJSONSource: Passthrough,
    Layer: () => null,
    Marker: ({ children, onPress }) => React.createElement(View, { onPress }, children),
  };
});

// The native sheet: its content shows while it is presented.
jest.mock("@expo/ui", () => {
  const React = require("react");
  const Passthrough = ({ children }) => React.createElement(React.Fragment, null, children);
  return {
    Host: Passthrough,
    RNHostView: Passthrough,
    BottomSheet: ({ isPresented, children }) => (isPresented ? children : null),
  };
});
