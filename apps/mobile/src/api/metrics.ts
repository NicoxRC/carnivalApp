import type { MetricType } from "@onde/core/types";

import { requestApi } from "@/api/client";

/** Counts a visit to a business's card or one of its buttons, for its owner's numbers. */
export function countMetric(id: string, type: MetricType) {
  void requestApi("/api/businesses/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, type }),
  }).catch(() => undefined);
}
