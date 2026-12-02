import { parseSchedule, type Schedule } from "@onde/core/api/schedule";
import { useCallback, useEffect, useState } from "react";

import { getApi } from "@/api/client";

export type ScheduleLoad =
  | { state: "loading" }
  | { state: "failed" }
  | { state: "ready"; schedule: Schedule };

/**
 * The whole schedule: every parade and event, the backend's "today" (Pasto time)
 * and which parade is the current one. `refresh` reads it again; a failed
 * refresh keeps the schedule already shown.
 */
export function useSchedule(): { load: ScheduleLoad; refresh: () => Promise<void> } {
  const [load, setLoad] = useState<ScheduleLoad>({ state: "loading" });

  const refresh = useCallback(
    () =>
      getApi("/api/schedule", parseSchedule).then(
        (schedule) => setLoad({ state: "ready", schedule }),
        () => setLoad((earlier) => (earlier.state === "ready" ? earlier : { state: "failed" })),
      ),
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { load, refresh };
}
