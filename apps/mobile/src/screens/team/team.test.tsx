import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { Alert } from "react-native";

import { logOutTeam } from "@/hooks/use-reporting";
import { resetTeam } from "@/hooks/use-team";
import { json, mockFetch, SAMPLE_COURSE_API } from "@/test/api";

import { TeamScreen } from "./index";

const ADMIN = { id: "u1", email: "ana@example.com", name: "Ana", roles: ["admin"], permissions: ["positions:any", "positions:own"], post: null };
const REPORTER = { ...ADMIN, roles: ["reporter"], permissions: ["positions:own"], post: "head" };

// What the system runs with each location, with the screen on or locked.
const runTask = (TaskManager.defineTask as jest.Mock).mock.calls[0][1] as (body: unknown) => Promise<void>;
const giveLocation = (accuracy = 8) =>
  act(() =>
    runTask({
      data: { locations: [{ coords: { latitude: 1.21, longitude: -77.28, accuracy }, timestamp: Date.now() }] },
      error: null,
    }),
  );

let positions: () => Response | Promise<Response>;
const accepted = (waiting = false) => json({ saved: 1, discarded: 0, waiting, serverTs: Date.now() });

beforeEach(async () => {
  await logOutTeam();
  resetTeam();
  localStorage.clear();
  jest.clearAllMocks();
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  positions = () => accepted();
});
afterEach(async () => {
  await act(() => logOutTeam());
  jest.restoreAllMocks();
});

async function enter(user: object) {
  const calls = mockFetch((path) => {
    if (path === "/api/auth/login") return json({ token: "t3am", expiresAt: Date.now() + 86_400_000, user });
    if (path === "/api/positions") return positions();
    if (path === "/api/course") return json(SAMPLE_COURSE_API);
    return json({ error: "No existe." }, 404);
  });
  await render(<TeamScreen />);
  await fireEvent.changeText(await screen.findByLabelText("Correo"), " ana@example.com ");
  await fireEvent.changeText(screen.getByLabelText("Contraseña"), "carnaval2027");
  await fireEvent.press(screen.getByRole("button", { name: "Entrar" }));
  await screen.findByRole("button", { name: "Empezar a reportar" });
  return () => calls.filter((c) => c.path === "/api/positions").map((c) => c.body as Record<string, unknown>[]);
}

const start = () => fireEvent.press(screen.getByRole("button", { name: "Empezar a reportar" }));

describe("TeamScreen", () => {
  it("logs in with the email and keeps a session that can be read with the phone locked", async () => {
    await enter(REPORTER);

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("onde.team", expect.stringContaining("t3am"), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    expect(screen.getByRole("header", { name: "Cabeza" })).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("sends a reporter's locations without a post: the backend knows it", async () => {
    const sent = await enter(REPORTER);
    await start();
    await waitFor(() => expect(Location.startLocationUpdatesAsync).toHaveBeenCalled());
    await giveLocation();

    expect(await screen.findByText("Mandando tu ubicación")).toBeOnTheScreen();
    expect(sent()).toEqual([[{ lat: 1.21, lng: -77.28, accuracyM: 8, ts: expect.any(Number) }]]);

    // The system gives one every second: they do not all go out.
    await giveLocation();
    expect(sent()).toHaveLength(1);
  });

  it("makes an admin pick the post first, and sends it", async () => {
    const sent = await enter(ADMIN);
    expect(screen.getByText(/el desfile salta de un lado a otro/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Empezar a reportar" })).toBeDisabled();

    await fireEvent.press(screen.getByRole("radio", { name: "Cola" }));
    await start();
    await giveLocation();

    await waitFor(() => expect(sent()).toEqual([[expect.objectContaining({ post: "tail" })]]));
  });

  it("keeps the points without signal and sends them together afterwards", async () => {
    positions = () => Promise.reject(new TypeError("offline"));
    const sent = await enter(REPORTER);
    await start();
    await giveLocation();
    expect(await screen.findByText(/Sin señal/)).toBeOnTheScreen();

    positions = () => accepted();
    await fireEvent.press(screen.getByRole("button", { name: "Estoy aquí" }));

    expect(await screen.findByText("nada")).toBeOnTheScreen();
    expect(sent().at(-1)).toHaveLength(2);
  });

  it("does not send a vague reading, but a waypoint can be marked", async () => {
    const sent = await enter(REPORTER);
    await start();
    await giveLocation(900);
    expect(screen.getByText(/El GPS está muy impreciso/)).toBeOnTheScreen();
    expect(sent()).toHaveLength(0);

    await fireEvent.press(screen.getByRole("button", { name: /El GPS no funciona/ }));
    const [first] = SAMPLE_COURSE_API.waypoints;
    await fireEvent.press(await screen.findByRole("radio", { name: first.name }));
    await fireEvent.press(screen.getByRole("button", { name: "Marcar este punto" }));

    await waitFor(() => expect(sent()).toEqual([[{ waypointId: first.id, ts: expect.any(Number) }]]));
  });

  it("stops reading the location when it finishes, and asks to log in again when the session expires", async () => {
    (Location.hasStartedLocationUpdatesAsync as jest.Mock).mockResolvedValue(true);
    jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      buttons?.find((b) => b.style === "destructive")?.onPress?.();
    });
    await enter(REPORTER);
    await start();
    await fireEvent.press(await screen.findByRole("button", { name: "Terminar el recorrido" }));
    await waitFor(() => expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledTimes(1));

    positions = () => json({ error: "Tu sesión venció." }, 401);
    await start();
    await giveLocation();

    expect(await screen.findByText("Tu sesión venció. Entrá otra vez.")).toBeOnTheScreen();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledTimes(2);
  });
});
