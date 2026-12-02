import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CourseEditorMapProps } from "@/components/admin/CourseEditorMap";
import { CoursesAdmin } from "@/components/admin/Courses";
import { json, logIn, mockFetch } from "@/test/api";
import { SAMPLE_COURSE_API } from "@onde/core/test/course";

// Each tap of the fake map lands 0.005° further north than the previous one.
const taps = vi.hoisted(() => ({ count: 0 }));

// MapLibre does not run in jsdom: the map is a stand-in with a button per gesture.
vi.mock("next/dynamic", () => ({
  default: () =>
    function FakeMap({ line, readOnly, onTap, onSelect }: CourseEditorMapProps) {
      return (
        <div>
          <p>{readOnly ? "mapa bloqueado" : "mapa editable"}</p>
          <button type="button" onClick={() => onTap([-77.28, Number((1.21 + 0.005 * taps.count++).toFixed(3))])}>
            tocar el mapa
          </button>
          {line.map((_, i) => (
            <button key={i} type="button" onClick={() => onSelect(i)}>
              elegir punto {i + 1}
            </button>
          ))}
        </div>
      );
    },
}));

const SUMMARY = {
  id: SAMPLE_COURSE_API.id,
  name: SAMPLE_COURSE_API.name,
  official: false,
  lengthM: SAMPLE_COURSE_API.lengthM,
  waypointCount: SAMPLE_COURSE_API.waypoints.length,
  paradeIds: ["d31-1"],
  locked: false,
};

function backend(locked = false, saveAnswer = () => json({}, 200)) {
  logIn(["courses:edit"]);
  return mockFetch((url, init) => {
    if (init.method === "PUT") return saveAnswer();
    if (url.pathname === "/api/admin/courses") return json({ courses: [{ ...SUMMARY, locked }] });
    if (url.pathname === `/api/admin/courses/${SUMMARY.id}`) {
      return json({ ...SAMPLE_COURSE_API, paradeIds: ["d31-1"], locked });
    }
    return json({}, 404);
  });
}

describe("CoursesAdmin", () => {
  beforeEach(() => {
    taps.count = 0;
  });

  it("draws a new course tap by tap, undoes, and sends it whole", async () => {
    const calls = backend();
    render(<CoursesAdmin onExpired={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Nueva senda" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Senda del 3" } });
    const tap = screen.getByRole("button", { name: "tocar el mapa" });
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(tap);
    expect(screen.getByText(/· 3 puntos/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    expect(screen.getByText(/· 2 puntos/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "elegir punto 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Borrar punto 2" }));
    expect(screen.getByText(/· 1 puntos/)).toBeTruthy();
    fireEvent.click(tap);

    fireEvent.click(screen.getByRole("button", { name: "Guardar senda" }));

    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.path).toBe("/api/admin/courses/senda-del-3");
    expect(put.body).toMatchObject({
      name: "Senda del 3",
      // Three taps, one undone, the second deleted, one more tap.
      geojson: { type: "LineString", coordinates: [[-77.28, 1.21], [-77.28, 1.225]] },
      waypoints: [],
    });
  });

  it("adds a waypoint in the Hitos mode and names it", async () => {
    const calls = backend();
    render(<CoursesAdmin onExpired={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Hitos" }));
    fireEvent.click(screen.getByRole("button", { name: "tocar el mapa" }));
    const added = SAMPLE_COURSE_API.waypoints.length + 1;
    fireEvent.change(screen.getByLabelText(`Hito ${added}: nombre`), { target: { value: "Plaza nueva" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar senda" }));

    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.path).toBe(`/api/admin/courses/${SUMMARY.id}`);
    const waypoints = (put.body as { waypoints: { name: string }[] }).waypoints;
    expect(waypoints.at(-1)).toMatchObject({ name: "Plaza nueva", kind: "square" });
  });

  it("a course already walked opens with its line locked, and can be duplicated", async () => {
    backend(true);
    render(<CoursesAdmin onExpired={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));

    expect(await screen.findByText(/Su línea no se puede cambiar/)).toBeTruthy();
    expect(screen.getByText("mapa bloqueado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Invertir sentido" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Duplicar" }));
    expect(await screen.findByText("Nueva senda")).toBeTruthy();
    expect((screen.getByLabelText("Nombre") as HTMLInputElement).value).toBe(`${SUMMARY.name} (copia)`);
    expect(screen.getByText("mapa editable")).toBeTruthy();
  });

  it("shows what the backend answers when it does not take the course", async () => {
    backend(false, () => json({ error: "El hito «Iglesia» queda lejos de la senda." }, 400));
    render(<CoursesAdmin onExpired={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Guardar senda" }));

    expect((await screen.findByRole("alert")).textContent).toBe("El hito «Iglesia» queda lejos de la senda.");
  });
});
