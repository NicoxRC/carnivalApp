"use client";

import * as maplibregl from "maplibre-gl";
import { type Map as MapGL, type Marker } from "maplibre-gl";
import type { Feature, LineString } from "geojson";
import { useEffect, useRef } from "react";

import { mapStyle, PASTO_CENTRE, TILES_BOUNDS, ZOOM_MAX, ZOOM_MIN } from "@/lib/map";
import { useCourse } from "@/lib/hooks/useCourse";

const EMPTY_LINE: Feature<LineString> = {
  type: "Feature",
  properties: {},
  geometry: { type: "LineString", coordinates: [] },
};

interface Props {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
}

export default function MapPicker({ lat, lng, onChange }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapGL | null>(null);
  const pin = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // Drawn as a reference to place the point; the map does not wait for it.
  const { course } = useCourse();
  const courseRef = useRef(course);
  courseRef.current = course;

  useEffect(() => {
    if (!container.current) return;
    const centre: [number, number] =
      lat !== null && lng !== null
        ? [lng, lat]
        : ((courseRef.current?.geojson.geometry.coordinates[0] as [number, number] | undefined) ?? PASTO_CENTRE);

    const m = new maplibregl.Map({
      container: container.current,
      style: mapStyle(),
      center: centre,
      zoom: lat !== null ? 16 : 14,
      maxBounds: TILES_BOUNDS,
      minZoom: ZOOM_MIN,
      maxZoom: ZOOM_MAX,
      dragRotate: false,
      attributionControl: { compact: true },
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    m.on("load", () => {
      m.addSource("course", { type: "geojson", data: courseRef.current?.geojson ?? EMPTY_LINE });
      m.addLayer({
        id: "course",
        type: "line",
        source: "course",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fd16ba", "line-width": 5, "line-opacity": 0.8 },
      });
    });

    const marker = new maplibregl.Marker({ color: "#2fa898", draggable: true });
    if (lat !== null && lng !== null) marker.setLngLat([lng, lat]).addTo(m);
    marker.on("dragend", () => {
      const p = marker.getLngLat();
      onChangeRef.current(p.lat, p.lng);
    });
    m.on("click", (e) => {
      marker.setLngLat(e.lngLat).addTo(m);
      onChangeRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    map.current = m;
    pin.current = marker;
    return () => {
      m.remove();
      map.current = null;
      pin.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const source = map.current?.getSource("course") as maplibregl.GeoJSONSource | undefined;
    if (course) source?.setData(course.geojson);
  }, [course]);

  return (
    <div
      ref={container}
      className="h-72 w-full overflow-hidden rounded-2xl border border-line-2"
      aria-label="Mapa para ubicar el comercio"
    />
  );
}
