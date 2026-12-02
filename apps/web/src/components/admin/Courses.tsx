"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useReducer, useState } from "react";

import {
  api,
  CARD_CLASS,
  failureText,
  Field,
  INPUT_CLASS,
  PrimaryButton,
  SecondaryButton,
  slugId,
} from "@/components/admin/common";
import type { EditorMode } from "@/components/admin/CourseEditorMap";
import { parseAdminCourse, parseCourseSummaries, type CourseSummary } from "@/lib/api/admin";
import {
  courseBody,
  editCourse,
  emptyDraft,
  lineLengthMetres,
  startEditing,
  type CourseDraft,
} from "@/lib/courseDraft";
import { WAYPOINT_KINDS, type Course, type WaypointKind } from "@onde/core/types";

// MapLibre is heavy: loaded only when a course is opened.
const CourseEditorMap = dynamic(() => import("@/components/admin/CourseEditorMap"), {
  ssr: false,
  loading: () => <div className="h-[460px] w-full rounded-2xl bg-paper-2" />,
});

const KIND_LABEL: Record<WaypointKind, string> = {
  church: "Iglesia",
  mall: "Centro comercial",
  school: "Colegio",
  university: "Universidad",
  square: "Plaza",
  park: "Parque",
  stadium: "Estadio",
  hospital: "Hospital",
};

function km(metres: number): string {
  return (metres / 1000).toFixed(2).replace(".", ",");
}

function draftOf(course: Course): CourseDraft {
  return {
    id: course.id,
    name: course.name,
    official: course.official,
    warning: course.warning ?? "",
    line: course.geojson.geometry.coordinates.map(([lng, lat]) => [lng, lat] as [number, number]),
    waypoints: course.waypoints.map(({ id, name, short, kind, lat, lng }) => ({ id, name, short, kind, lat, lng })),
  };
}

function copyOf(draft: CourseDraft): CourseDraft {
  return { ...draft, id: null, name: `${draft.name} (copia)` };
}

interface Open {
  // Changes when another course is opened, so the editor starts again.
  key: number;
  draft: CourseDraft;
  locked: boolean;
  paradeIds: string[];
}

export function CoursesAdmin({ onExpired }: { onExpired: () => void }) {
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);

  const reload = useCallback(async () => {
    const r = await api<unknown>("/api/admin/courses");
    if (!r.ok) {
      if (r.status === 401) onExpired();
      else setError(failureText(r));
      return;
    }
    try {
      setCourses(parseCourseSummaries(r.data));
      setError(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Respuesta inválida.");
    }
  }, [onExpired]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const show = (draft: CourseDraft, locked = false, paradeIds: string[] = []) =>
    setOpen((o) => ({ key: (o?.key ?? 0) + 1, draft, locked, paradeIds }));

  const fetchCourse = async (id: string) => {
    const r = await api<unknown>(`/api/admin/courses/${encodeURIComponent(id)}`);
    if (!r.ok) {
      if (r.status === 401) onExpired();
      setError(failureText(r));
      return null;
    }
    try {
      return parseAdminCourse(r.data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Respuesta inválida.");
      return null;
    }
  };

  const edit = async (id: string) => {
    const found = await fetchCourse(id);
    if (found) show(draftOf(found.course), found.locked, found.paradeIds);
  };

  const duplicate = async (id: string) => {
    const found = await fetchCourse(id);
    if (found) show(copyOf(draftOf(found.course)));
  };

  const remove = async (c: CourseSummary) => {
    if (!confirm(`¿Borrar la senda «${c.name}»?`)) return;
    const r = await api(`/api/admin/courses/${encodeURIComponent(c.id)}`, { method: "DELETE" });
    if (!r.ok) {
      if (r.status === 401) onExpired();
      setError(failureText(r));
      return;
    }
    setError(null);
    void reload();
  };

  /** Returns the error to show, or `null` if it was saved. */
  const save = async (draft: CourseDraft): Promise<string | null> => {
    const id = draft.id ?? slugId(draft.name, (courses ?? []).map((c) => c.id));
    const r = await api(`/api/admin/courses/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(courseBody(draft)),
    });
    if (!r.ok) {
      if (r.status === 401) onExpired();
      return failureText(r);
    }
    setOpen(null);
    void reload();
    return null;
  };

  if (open) {
    return (
      <CourseEditor
        key={open.key}
        start={open.draft}
        locked={open.locked}
        paradeIds={open.paradeIds}
        onSave={save}
        onDuplicate={(draft) => show(copyOf(draft))}
        onClose={() => setOpen(null)}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="display-font text-[20px] text-ink">Sendas</h2>
        <SecondaryButton onClick={() => show(emptyDraft())}>Nueva senda</SecondaryButton>
      </div>
      <p className="text-[13px] text-ink-3">
        Cada desfile recorre su senda: la elegís en Programación. Dejá listas las de todos los días antes del
        carnaval.
      </p>
      {error ? <p className="text-sm font-semibold text-alert">{error}</p> : null}

      <div className={`${CARD_CLASS} overflow-hidden p-0`}>
        {courses === null ? (
          <p className="p-5 text-sm text-ink-3">Cargando…</p>
        ) : courses.length === 0 ? (
          <p className="p-5 text-sm text-ink-3">No hay sendas. Dibujá la primera.</p>
        ) : (
          <ul className="divide-y divide-line">
            {courses.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 px-5 py-3.5">
                <div className="min-w-48 flex-1">
                  <p className="font-bold text-ink">
                    {c.name}
                    {c.locked && (
                      <span className="ml-2 rounded bg-paper-2 px-1.5 py-0.5 align-middle text-[10px] font-extrabold tracking-wider text-ink-3">
                        YA SE RECORRIÓ
                      </span>
                    )}
                  </p>
                  <p className="text-[13px] text-ink-3">
                    {km(c.lengthMetres)} km · {c.waypointCount} hitos ·{" "}
                    {c.paradeIds.length === 0 ? "ningún desfile la usa" : `la usan: ${c.paradeIds.join(", ")}`}
                    {c.official ? "" : " · no oficial"}
                  </p>
                </div>
                <SecondaryButton onClick={() => void edit(c.id)}>Editar</SecondaryButton>
                <SecondaryButton onClick={() => void duplicate(c.id)}>Duplicar</SecondaryButton>
                <SecondaryButton danger onClick={() => void remove(c)}>
                  Borrar
                </SecondaryButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CourseEditor({
  start,
  locked,
  paradeIds,
  onSave,
  onDuplicate,
  onClose,
}: {
  start: CourseDraft;
  locked: boolean;
  paradeIds: string[];
  onSave: (draft: CourseDraft) => Promise<string | null>;
  onDuplicate: (draft: CourseDraft) => void;
  onClose: () => void;
}) {
  const [editing, dispatch] = useReducer(editCourse, start, startEditing);
  const [mode, setMode] = useState<EditorMode>("line");
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { draft } = editing;
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);
  // Its line may not change: the waypoints and the texts still can.
  const lineLocked = locked && mode === "line";
  const lengthM = lineLengthMetres(draft.line);

  const close = () => {
    if (!dirty || confirm("¿Descartar los cambios?")) onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(await onSave(draft));
    setSaving(false);
  };

  const removeSelected = () => {
    if (selected === null) return;
    dispatch({ type: "remove", index: selected });
    setSelected(null);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="display-font text-[20px] text-ink">{draft.id ? "Editar senda" : "Nueva senda"}</h2>
        <span className="ml-auto" />
        {draft.id && <SecondaryButton onClick={() => onDuplicate(draft)}>Duplicar</SecondaryButton>}
        <SecondaryButton onClick={close}>Volver</SecondaryButton>
      </div>

      {locked && (
        <p className="rounded-xl bg-paper px-4 py-3 text-[13px] font-semibold text-warn-text">
          {paradeIds.length > 0 ? `Un desfile ya recorrió esta senda (${paradeIds.join(", ")}). ` : ""}
          Su línea no se puede cambiar, porque las posiciones guardadas están medidas sobre ella. Podés cambiar el nombre y
          los hitos, o duplicarla para dibujar otra.
        </p>
      )}

      <div className={`${CARD_CLASS} flex flex-wrap items-end gap-3`}>
        <div className="min-w-56 flex-1">
          <Field label="Nombre">
            <input
              value={draft.name}
              onChange={(e) => dispatch({ type: "details", changes: { name: e.target.value } })}
              className={INPUT_CLASS}
              required
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-bold text-ink">
          <input
            type="checkbox"
            checked={draft.official}
            onChange={(e) => dispatch({ type: "details", changes: { official: e.target.checked } })}
          />
          Es la senda oficial
        </label>
        <div className="w-full">
          <Field label="Aviso para el público" help="Opcional. Por ejemplo, que el trazado todavía no está confirmado.">
            <input
              value={draft.warning}
              onChange={(e) => dispatch({ type: "details", changes: { warning: e.target.value } })}
              className={INPUT_CLASS}
            />
          </Field>
        </div>
      </div>

      <div className={`${CARD_CLASS} space-y-3`}>
        <div className="flex flex-wrap items-center gap-2">
          <SecondaryButton active={mode === "line"} onClick={() => setMode("line")}>
            Línea
          </SecondaryButton>
          <SecondaryButton
            active={mode === "waypoints"}
            onClick={() => {
              setMode("waypoints");
              setSelected(null);
            }}
          >
            Hitos
          </SecondaryButton>
          <span className="ml-auto text-[14px] font-bold text-ink" aria-live="polite">
            {km(lengthM)} km · {draft.line.length} puntos
          </span>
        </div>

        <p className="text-[13px] text-ink-3">
          {lineLocked
            ? "La línea está bloqueada. Pasá a Hitos para mover o agregar puntos de referencia."
            : mode === "line"
              ? "Tocá el mapa para agregar un punto al final; la línea va recta entre los puntos. Arrastrá un punto para moverlo, o el círculo claro de la mitad de un tramo para meter uno ahí. Tocá un punto para elegirlo y borrarlo. El punto oscuro es el inicio y el rosado el final."
              : "Tocá el mapa donde está el lugar (una iglesia, un centro comercial) y ponele nombre abajo. Arrastralo para moverlo."}
        </p>

        <div className="flex flex-wrap gap-2">
          <SecondaryButton onClick={() => dispatch({ type: "undo" })}>Deshacer</SecondaryButton>
          {!locked && (
            <SecondaryButton onClick={() => dispatch({ type: "reverse" })}>Invertir sentido</SecondaryButton>
          )}
          {selected !== null && !lineLocked && (
            <SecondaryButton danger onClick={removeSelected}>
              Borrar punto {selected + 1}
            </SecondaryButton>
          )}
        </div>

        <CourseEditorMap
          line={draft.line}
          waypoints={draft.waypoints}
          mode={mode}
          selected={selected}
          readOnly={lineLocked}
          onTap={(point) => {
            setSelected(null);
            if (mode === "line") dispatch({ type: "append", point });
            else dispatch({ type: "addWaypoint", lng: point[0], lat: point[1] });
          }}
          onSelect={setSelected}
          onMove={(index, point) => dispatch({ type: "move", index, point })}
          onInsert={(index, point) => {
            setSelected(null);
            dispatch({ type: "insert", index, point });
          }}
          onMoveWaypoint={(id, [lng, lat]) => dispatch({ type: "moveWaypoint", id, lat, lng })}
        />
      </div>

      <div className={`${CARD_CLASS} space-y-3`}>
        <h3 className="text-[15px] font-extrabold text-ink">Hitos</h3>
        {draft.waypoints.length === 0 ? (
          <p className="text-[13px] text-ink-3">Todavía no hay hitos. Pasá a Hitos y tocá el mapa.</p>
        ) : (
          <ul className="space-y-3">
            {draft.waypoints.map((w, i) => (
              <li key={w.id} className="flex flex-wrap items-end gap-2">
                <div className="min-w-48 flex-1">
                  <Field label={`Hito ${i + 1}: nombre`}>
                    <input
                      value={w.name}
                      onChange={(e) => dispatch({ type: "editWaypoint", id: w.id, changes: { name: e.target.value } })}
                      className={INPUT_CLASS}
                      required
                    />
                  </Field>
                </div>
                <Field label={`Hito ${i + 1}: nombre corto`}>
                  <input
                    value={w.short}
                    onChange={(e) => dispatch({ type: "editWaypoint", id: w.id, changes: { short: e.target.value } })}
                    className={INPUT_CLASS}
                    placeholder="Para el mapa"
                  />
                </Field>
                <Field label={`Hito ${i + 1}: tipo`}>
                  <select
                    value={w.kind}
                    onChange={(e) =>
                      dispatch({ type: "editWaypoint", id: w.id, changes: { kind: e.target.value as WaypointKind } })
                    }
                    className={INPUT_CLASS}
                  >
                    {WAYPOINT_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </Field>
                <SecondaryButton danger onClick={() => dispatch({ type: "removeWaypoint", id: w.id })}>
                  Quitar
                </SecondaryButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold text-alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <PrimaryButton disabled={saving || draft.line.length < 2}>{saving ? "Guardando…" : "Guardar senda"}</PrimaryButton>
        <SecondaryButton onClick={close}>Cancelar</SecondaryButton>
      </div>
    </form>
  );
}
