"use client";

import * as maplibregl from "maplibre-gl";
import { type Map as MapGL } from "maplibre-gl";
import { useEffect, useRef } from "react";

import { mapStyle, TILES_BOUNDS, ZOOM_MAX, ZOOM_MIN } from "@/lib/map";
import type { Course } from "@onde/core/types";

/** A course on its own, to look at: the schedule shows each day's this way. */
export default function CourseMap({ course, label }: { course: Course; label: string }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapGL | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const c of course.geojson.geometry.coordinates) bounds.extend([c[0], c[1]]);

    const m = new maplibregl.Map({
      container: container.current,
      style: mapStyle(),
      bounds,
      fitBoundsOptions: { padding: 28 },
      maxBounds: TILES_BOUNDS,
      minZoom: ZOOM_MIN,
      maxZoom: ZOOM_MAX,
      dragRotate: false,
      attributionControl: { compact: true },
    });
    m.touchZoomRotate.disableRotation();

    m.on("load", () => {
      m.addSource("course", { type: "geojson", data: course.geojson });
      m.addLayer({
        id: "course",
        type: "line",
        source: "course",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fd16ba", "line-width": 5, "line-opacity": 0.85 },
      });
    });

    // Where it starts, so the direction of the parade is clear.
    const [lng, lat] = course.geojson.geometry.coordinates[0];
    new maplibregl.Marker({ color: "#161468", scale: 0.7 }).setLngLat([lng, lat]).addTo(m);

    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, [course]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={label}
      className="mt-2.5 h-56 w-full overflow-hidden rounded-xl border border-line-2"
    />
  );
}
