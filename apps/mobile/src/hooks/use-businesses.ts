import { parseBusinesses } from "@onde/core/api/businesses";
import type { Business } from "@onde/core/types";
import { useEffect, useState } from "react";

import { getApi } from "@/api/client";

/** The businesses and services on the map, read once when a layer needs them. */
export function useBusinesses(active: boolean): Business[] {
  const [businesses, setBusinesses] = useState<Business[]>([]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    getApi("/api/businesses", parseBusinesses).then(
      (list) => {
        if (alive) setBusinesses(list);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [active]);

  return businesses;
}
