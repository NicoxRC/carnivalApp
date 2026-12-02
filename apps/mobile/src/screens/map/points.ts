import { isService, offerActive } from "@onde/core/businesses";
import type { Business, Course, ParadeState } from "@onde/core/types";

import { mapColors } from "@/theme";

// What can be turned on and off on the map. Stages need the schedule and come
// with the schedule screens.
export const LAYERS = [
  { id: "parade", key: "layer.parade", color: mapColors.head },
  { id: "business", key: "layer.businesses", color: mapColors.business },
  { id: "servicio", key: "layer.services", color: mapColors.service },
] as const;

export type LayerId = (typeof LAYERS)[number]["id"];

export interface MapPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  category: string;
  group: "business" | "servicio";
  description?: string;
  address?: string;
  hours?: string;
  offer: string | null;
  plan: "basic" | "featured" | null;
  menu: { name: string; price: string }[];
  whatsapp: string | null;
  link: string | null;
}


/** The businesses and services of the layers that are on, as map points. */
export function pointsOf(
  businesses: Business[],
  layers: ReadonlySet<LayerId>,
  state: ParadeState | null,
  course: Course | null,
): MapPoint[] {
  const points: MapPoint[] = [];
  for (const c of businesses) {
    const service = isService(c.category);
    if (!layers.has(service ? "servicio" : "business")) continue;
    points.push({
      id: c.id,
      name: c.name,
      lat: c.lat,
      lng: c.lng,
      category: c.category,
      group: service ? "servicio" : "business",
      description: c.description,
      address: c.address,
      hours: c.hours,
      offer: offerActive(c, state, course) ? c.offer : null,
      plan: c.plan,
      menu: c.menu,
      whatsapp: c.whatsapp,
      link: c.link,
    });
  }
  return points;
}
