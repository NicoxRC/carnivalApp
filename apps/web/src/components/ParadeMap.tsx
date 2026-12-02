"use client";

import * as maplibregl from "maplibre-gl";
import { type LngLatBoundsLike, type Map as MapGL, type Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { FeatureCollection } from "geojson";

import { LEVEL_COLOR, type Density } from "@onde/core/density";
import { noSignal } from "@onde/core/eta";
import { timeAgo } from "@onde/core/format";
import { mapStyle, TILES_BOUNDS, ZOOM_MAX, ZOOM_MIN } from "@/lib/map";
import { EMPTY_LINE, pointAtMetre, stretch } from "@onde/core/course";
import { pointColor, pointIcon, WAYPOINT_ICON } from "@onde/core/map-icons";
import { POSTS, type Course, type ParadeState, type Post } from "@onde/core/types";
import type { UserLocation } from "@/lib/hooks/useUserLocation";

const NAME_LABEL: Record<Post, string> = { head: "Cabeza", middle: "Mitad", tail: "Cola" };

const LABELS_ZOOM = 13.6;

export interface MapPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  category: string;
  group: "stage" | "business" | "servicio";
  description?: string;
  address?: string;
  hours?: string;
  offer?: string | null;
  plan?: "basic" | "featured" | null;
  menu?: { name: string; price: string }[];
  whatsapp?: string | null;
  link?: string | null;
}

export type Framing =
  | { mode: "all" | "me" | "head"; nonce: number }
  | { mode: "point"; lat: number; lng: number; nonce: number };

interface Props {
  course: Course;
  state: ParadeState | null;
  points: MapPoint[];
  density: Density | null;
  pickedPoint: string | null;
  onPointClick: (point: MapPoint) => void;
  location: UserLocation | null;
  now: number;
  pickingPoint: boolean;
  onPointPicked: (lat: number, lng: number) => void;
  framing: Framing | null;
  meetingM?: number | null;
}

function courseBounds(course: Course): LngLatBoundsLike {
  const b = new maplibregl.LngLatBounds();
  for (const c of course.geojson.geometry.coordinates) b.extend([c[0], c[1]]);
  return b;
}

const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };

function headLabel(ts: number, now: number, off: boolean): string {
  if (off) return "sin señal";
  return `Va por acá · ${timeAgo(ts, now).replace("hace ", "")}`;
}

export default function ParadeMap({
  course,
  state,
  points,
  density,
  pickedPoint,
  onPointClick,
  location,
  now,
  pickingPoint,
  onPointPicked,
  framing,
  meetingM = null,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapGL | null>(null);
  const ready = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const markers = useRef(new Map<Post, Marker>());
  const pointMarkers = useRef(new Map<string, Marker>());
  const waypointMarkers = useRef(new Map<string, Marker>());
  const [zoom, setZoom] = useState(13);
  const userMarker = useRef<Marker | null>(null);
  const meetingMarker = useRef<Marker | null>(null);
  const onPoint = useRef(onPointPicked);
  const onPointClickRef = useRef(onPointClick);
  const marking = useRef(pickingPoint);
  // Read by the effects that must not run again when the course changes.
  const courseRef = useRef(course);
  // The course the map was last framed on: another one (another day) is framed again.
  const framedCourse = useRef(course.id);

  courseRef.current = course;
  onPoint.current = onPointPicked;
  onPointClickRef.current = onPointClick;
  marking.current = pickingPoint;

  useEffect(() => {
    if (!container.current || map.current) return;

    const m = new maplibregl.Map({
      container: container.current,
      style: mapStyle(),
      bounds: courseBounds(courseRef.current),
      fitBoundsOptions: { padding: 56 },
      maxBounds: TILES_BOUNDS,
      minZoom: ZOOM_MIN,
      maxZoom: ZOOM_MAX,
      attributionControl: { compact: true },
      pitchWithRotate: false,
      dragRotate: false,
      touchZoomRotate: true,
    });
    m.touchZoomRotate.disableRotation();

    m.on("error", (e) => console.error("[map]", e.error?.message ?? e));

    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __map?: MapGL }).__map = m;
    }

    m.on("load", () => {
      m.addSource("crowd", { type: "geojson", data: EMPTY_COLLECTION });
      m.addSource("course", { type: "geojson", data: courseRef.current.geojson });

      m.addLayer({
        id: "crowd",
        type: "line",
        source: "crowd",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": 38,
          "line-blur": 16,
          "line-opacity": 0.62,
          "line-color": [
            "match",
            ["get", "level"],
            "full",
            LEVEL_COLOR.full,
            "busy",
            LEVEL_COLOR.busy,
            LEVEL_COLOR.calm,
          ],
        },
      });
      m.addSource("stretch-ahead", { type: "geojson", data: EMPTY_LINE });
      m.addSource("stretch-parade", { type: "geojson", data: EMPTY_LINE });

      m.addLayer({
        id: "course-done",
        type: "line",
        source: "course",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#cdbb9c", "line-width": 9 },
      });

      m.addLayer({
        id: "course-ahead",
        type: "line",
        source: "stretch-ahead",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#161468", "line-width": 6, "line-dasharray": [0.5, 2] },
      });

      m.addLayer({
        id: "course-parade",
        type: "line",
        source: "stretch-parade",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fd16ba", "line-width": 11 },
      });

      ready.current = true;
      setMapReady(true);
      m.resize();
    });

    m.on("zoom", () => setZoom(m.getZoom()));

    m.on("click", (e) => {
      if (!marking.current) return;
      onPoint.current(e.lngLat.lat, e.lngLat.lng);
    });

    map.current = m;
    const markerMaps = [markers.current, pointMarkers.current, waypointMarkers.current];

    return () => {
      m.remove();
      map.current = null;
      ready.current = false;
      setMapReady(false);
      for (const markerMap of markerMaps) markerMap.clear();
      userMarker.current = null;
      meetingMarker.current = null;
    };
  }, []);

  useEffect(() => {
    const c = container.current;
    if (c) c.style.cursor = pickingPoint ? "crosshair" : "";
  }, [pickingPoint]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current || !state) return;

    for (const post of POSTS) {
      const pos = state.positions[post];
      const existing = markers.current.get(post);

      if (!pos) {
        existing?.remove();
        markers.current.delete(post);
        continue;
      }

      const off = noSignal(pos.ts, now);

      if (existing) {
        existing.setLngLat([pos.lng, pos.lat]);
        const el = existing.getElement();
        el.querySelector(".marker")?.classList.toggle("marker--off", off);
        const bubble = el.querySelector(".head-bubble");
        if (bubble) bubble.textContent = headLabel(pos.ts, now, off);
        continue;
      }

      const root = document.createElement("div");
      root.className = "parade-marker";

      const point = document.createElement("div");
      point.className = `marker marker--${post}${off ? " marker--off" : ""}`;
      point.setAttribute("role", "img");
      point.setAttribute("aria-label", NAME_LABEL[post]);
      point.title = NAME_LABEL[post];
      if (post === "head") {
        point.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M6 3l12 9-12 9z"/></svg>';
      }
      root.appendChild(point);

      if (post === "head") {
        const bubble = document.createElement("div");
        bubble.className = "head-bubble";
        bubble.textContent = headLabel(pos.ts, now, off);
        root.appendChild(bubble);
      }

      markers.current.set(
        post,
        new maplibregl.Marker({ element: root }).setLngLat([pos.lng, pos.lat]).addTo(m),
      );
    }
  }, [state, now, mapReady]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current || !state) return;

    const missingSource = m.getSource("stretch-ahead") as maplibregl.GeoJSONSource | undefined;
    const paradeSource = m.getSource("stretch-parade") as maplibregl.GeoJSONSource | undefined;
    if (!missingSource || !paradeSource) return;

    const head = state.positions.head;
    if (!head) {
      missingSource.setData(stretch(course, 0, course.lengthMetres));
      paradeSource.setData(EMPTY_LINE);
      return;
    }

    missingSource.setData(stretch(course, head.metres, course.lengthMetres));
    paradeSource.setData(stretch(course, state.positions.tail?.metres ?? 0, head.metres));
  }, [state, course, mapReady]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;

    (m.getSource("course") as maplibregl.GeoJSONSource | undefined)?.setData(course.geojson);
    if (framedCourse.current !== course.id) {
      framedCourse.current = course.id;
      m.fitBounds(courseBounds(course), { padding: 56, duration: 600 });
    }

    // Another course brings other waypoints: the old ones go.
    for (const marker of waypointMarkers.current.values()) marker.remove();
    waypointMarkers.current.clear();
    for (const h of course.waypoints) {
      const el = document.createElement("div");
      el.className = "waypoint";
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", h.name);
      el.title = h.name;
      // The icon is ours; the name comes from the panel, so it goes in as text, never as HTML.
      el.innerHTML =
        `<span class="waypoint__icon"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" ` +
        `stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ` +
        `aria-hidden="true">${WAYPOINT_ICON[h.kind]}</svg></span>`;
      const name = document.createElement("span");
      name.className = "waypoint__name";
      name.textContent = h.short;
      el.append(name);

      waypointMarkers.current.set(
        h.id,
        new maplibregl.Marker({ element: el }).setLngLat([h.lng, h.lat]).addTo(m),
      );
    }
  }, [course, mapReady]);

  useEffect(() => {
    const show = zoom >= LABELS_ZOOM;
    for (const marker of waypointMarkers.current.values()) {
      marker.getElement().classList.toggle("waypoint--unnamed", !show);
    }
  }, [zoom, course, mapReady]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;

    const current = new Set(points.map((p) => p.id));
    for (const [id, marker] of pointMarkers.current) {
      if (!current.has(id)) {
        marker.remove();
        pointMarkers.current.delete(id);
      }
    }

    for (const p of points) {
      if (pointMarkers.current.has(p.id)) continue;
      const color = pointColor(p.category);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "map-point";
      el.style.setProperty("--color-punto", color);
      el.setAttribute("aria-label", `${p.name}. Ver información.`);
      el.title = p.name;
      el.innerHTML =
        `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${color}" ` +
        `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
        `${pointIcon(p.category)}</svg>`;

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onPointClickRef.current(p);
      });

      pointMarkers.current.set(
        p.id,
        new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m),
      );
    }
  }, [points, mapReady]);

  useEffect(() => {
    for (const [id, marker] of pointMarkers.current) {
      marker.getElement().classList.toggle("map-point--active", id === pickedPoint);
    }
  }, [pickedPoint, points]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;
    const source = m.getSource("crowd") as maplibregl.GeoJSONSource | undefined;
    if (!source) return;

    if (!density || !density.enough) {
      source.setData(EMPTY_COLLECTION);
      return;
    }

    source.setData({
      type: "FeatureCollection",
      features: density.bins.map((b) => ({
        ...stretch(course, b.fromM, b.toM),
        properties: { level: b.level, count: b.count },
      })),
    } as FeatureCollection);
  }, [density, course, mapReady]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;

    if (!location) {
      userMarker.current?.remove();
      userMarker.current = null;
      return;
    }

    if (userMarker.current) {
      userMarker.current.setLngLat([location.lng, location.lat]);
      return;
    }

    const el = document.createElement("div");
    el.className = "user-marker";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Tu ubicación");
    el.innerHTML = '<span></span><span class="halo"></span><span></span>';
    userMarker.current = new maplibregl.Marker({ element: el })
      .setLngLat([location.lng, location.lat])
      .addTo(m);
  }, [location, mapReady]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;
    meetingMarker.current?.remove();
    meetingMarker.current = null;
    if (meetingM === null) return;
    const { lat, lng } = pointAtMetre(courseRef.current, meetingM);
    const el = document.createElement("div");
    el.className = "meeting-marker";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Punto de encuentro");
    el.innerHTML =
      '<svg width="34" height="34" viewBox="0 0 24 24" fill="#161468" stroke="#fff" stroke-width="1.4" aria-hidden="true"><path d="M12 22s7-6.6 7-12a7 7 0 1 0-14 0c0 5.4 7 12 7 12z"/><circle cx="12" cy="10" r="2.6" fill="#fbb724" stroke="none"/></svg>';
    meetingMarker.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(m);
    m.easeTo({ center: [lng, lat], zoom: 15.5, duration: 600 });
  }, [meetingM, mapReady]);

  useEffect(() => {
    const m = map.current;
    if (!m || !framing) return;

    if (framing.mode === "all") {
      m.fitBounds(courseBounds(courseRef.current), { padding: 56, duration: 600 });
      return;
    }
    if (framing.mode === "me" && location) {
      m.easeTo({ center: [location.lng, location.lat], zoom: 15.5, duration: 600 });
      return;
    }
    if (framing.mode === "head" && state?.positions.head) {
      const c = state.positions.head;
      m.easeTo({ center: [c.lng, c.lat], zoom: 15.5, duration: 600 });
      return;
    }
    if (framing.mode === "point") {
      m.easeTo({
        center: [framing.lng, framing.lat],
        zoom: 16,
        offset: [0, -120],
        duration: 600,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framing?.nonce]);

  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" aria-label="Mapa del desfile" />
    </div>
  );
}
