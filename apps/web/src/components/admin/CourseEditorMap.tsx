"use client";

import * as maplibregl from "maplibre-gl";
import { type Map as MapGL, type Marker } from "maplibre-gl";
import type { Feature, LineString } from "geojson";
import { useEffect, useRef, useState } from "react";

import { midpoints, type DraftWaypoint, type LinePoint } from "@/lib/courseDraft";
import { mapStyle, PASTO_CENTRE, TILES_BOUNDS, ZOOM_MAX, ZOOM_MIN } from "@/lib/map";

export type EditorMode = "line" | "waypoints";

export interface CourseEditorMapProps {
  line: LinePoint[];
  waypoints: DraftWaypoint[];
  mode: EditorMode;
  // The point of the line picked to delete it.
  selected: number | null;
  readOnly: boolean;
  onTap: (point: LinePoint) => void;
  onSelect: (index: number) => void;
  onMove: (index: number, point: LinePoint) => void;
  onInsert: (index: number, point: LinePoint) => void;
  onMoveWaypoint: (id: string, point: LinePoint) => void;
}

function asLine(line: LinePoint[]): Feature<LineString> {
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line } };
}

// A marker's clicks are its own: they must not also reach the map and add a point.
function ownClicks(el: HTMLElement, onClick?: () => void) {
  el.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick?.();
  });
}

function handle(className: string, label: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  el.title = label;
  return el;
}

/**
 * The editor's map: tapping adds a point at the end (or a waypoint), each point
 * can be dragged, and dragging the middle of a segment inserts one there.
 */
export default function CourseEditorMap(props: CourseEditorMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapGL | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  // The latest props, for the map's own handlers, set once.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    if (!container.current) return;
    const { line, waypoints } = latest.current;
    const bounds = new maplibregl.LngLatBounds();
    for (const p of line) bounds.extend(p);
    for (const w of waypoints) bounds.extend([w.lng, w.lat]);

    const m = new maplibregl.Map({
      container: container.current,
      style: mapStyle(),
      ...(bounds.isEmpty() ? { center: PASTO_CENTRE, zoom: 14 } : { bounds, fitBoundsOptions: { padding: 48 } }),
      maxBounds: TILES_BOUNDS,
      minZoom: ZOOM_MIN,
      maxZoom: ZOOM_MAX,
      dragRotate: false,
      doubleClickZoom: false,
      attributionControl: { compact: true },
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    m.on("load", () => {
      m.addSource("draft", { type: "geojson", data: asLine(latest.current.line) });
      m.addLayer({
        id: "draft",
        type: "line",
        source: "draft",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fd16ba", "line-width": 5, "line-opacity": 0.85 },
      });
      setReady(true);
    });

    m.on("click", (e) => {
      if (latest.current.readOnly) return;
      latest.current.onTap([e.lngLat.lng, e.lngLat.lat]);
    });

    map.current = m;
    return () => {
      for (const marker of markers.current) marker.remove();
      markers.current = [];
      m.remove();
      map.current = null;
      setReady(false);
    };
  }, []);

  const { line, waypoints, mode, selected, readOnly } = props;

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    (m.getSource("draft") as maplibregl.GeoJSONSource | undefined)?.setData(asLine(line));

    // Few points (a parade is tens of them): drawn again whole on every change.
    for (const marker of markers.current) marker.remove();
    markers.current = [];
    const add = (el: HTMLElement, at: LinePoint, draggable: boolean, onDragEnd?: (p: LinePoint) => void) => {
      const marker = new maplibregl.Marker({ element: el, draggable }).setLngLat(at).addTo(m);
      if (onDragEnd) {
        marker.on("dragend", () => {
          const p = marker.getLngLat();
          onDragEnd([p.lng, p.lat]);
        });
      }
      markers.current.push(marker);
    };
    const editingLine = !readOnly && mode === "line";

    line.forEach((p, i) => {
      const first = i === 0;
      const last = i === line.length - 1 && line.length > 1;
      const el = handle(
        `course-vertex${first ? " course-vertex--start" : last ? " course-vertex--end" : ""}${
          i === selected ? " course-vertex--selected" : ""
        }`,
        first ? "Inicio de la senda" : last ? "Final de la senda" : `Punto ${i + 1}`,
      );
      ownClicks(el, editingLine ? () => latest.current.onSelect(i) : undefined);
      add(el, p, editingLine, (to) => latest.current.onMove(i, to));
    });

    if (editingLine) {
      midpoints(line).forEach((p, i) => {
        const el = handle("course-midpoint", "Arrastrá para agregar un punto aquí");
        ownClicks(el);
        add(el, p, true, (to) => latest.current.onInsert(i, to));
      });
    }

    for (const w of waypoints) {
      const el = handle("course-waypoint", w.name || "Hito sin nombre");
      const name = document.createElement("span");
      // Typed in the panel: text, never HTML.
      name.textContent = w.short || w.name || "?";
      el.append(name);
      ownClicks(el);
      add(el, [w.lng, w.lat], !readOnly && mode === "waypoints", (to) => latest.current.onMoveWaypoint(w.id, to));
    }
  }, [line, waypoints, mode, selected, readOnly, ready]);

  return (
    <div
      ref={container}
      className={`h-[460px] w-full overflow-hidden rounded-2xl border border-line-2 ${readOnly ? "" : "cursor-crosshair"}`}
      aria-label="Mapa para dibujar la senda"
    />
  );
}
