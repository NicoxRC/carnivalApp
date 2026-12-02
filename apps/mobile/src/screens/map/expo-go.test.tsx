import { SAMPLE_COURSE } from "@onde/core/test/course";
import { render, screen } from "@testing-library/react-native";

import { resetCourse } from "@/hooks/use-course";
import { setLanguage } from "@/i18n";
import { prepareMapFiles } from "@/map/files";
import { json, mockFetch, paradeAt, SAMPLE_COURSE_API } from "@/test/api";

import { MapScreen } from "./index";

// In Expo Go there is no MapLibre: the screen works without the base map.
jest.mock("expo", () => ({ ...jest.requireActual("expo"), isRunningInExpoGo: () => true }));
jest.mock("./parade-map", () => {
  throw new Error("MapLibre is not in Expo Go");
});
jest.mock("@/api/sse", () => ({ readEventStream: jest.fn(() => new Promise(() => undefined)) }));
jest.mock("@/map/files", () => ({ prepareMapFiles: jest.fn() }));

beforeEach(() => {
  setLanguage("es");
  resetCourse();
  localStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

it("runs without the map in Expo Go, and says why", async () => {
  mockFetch((path) => {
    if (path === "/api/state") return json(paradeAt(SAMPLE_COURSE, 400));
    if (path === "/api/course") return json(SAMPLE_COURSE_API);
    return json({ businesses: [] });
  });
  await render(<MapScreen />);

  expect(await screen.findByText(/El mapa necesita la build de desarrollo/)).toBeOnTheScreen();
  expect(screen.getByText("Desfile de Colonias")).toBeOnTheScreen();
  expect(screen.getByText("¿En qué parte estás?")).toBeOnTheScreen();
  expect(prepareMapFiles).not.toHaveBeenCalled();
});
