import { parseParadeState } from "@onde/core/api/state";
import type { ParadeState } from "@onde/core/types";
import { useCallback, useEffect, useState } from "react";

import { getApi } from "@/api/client";

/**
 * A snapshot of the current parade (`/api/state`): its name, its state and the
 * team's messages. The map follows it live; the schedule screens only need it
 * when they open and when the person pulls to refresh.
 */
export function useCurrentParade(): { parade: ParadeState | null; refresh: () => Promise<void> } {
  const [parade, setParade] = useState<ParadeState | null>(null);

  const refresh = useCallback(
    () =>
      getApi("/api/state", parseParadeState).then(
        (state) => setParade(state),
        // The one shown stays; without one, the screen works from the schedule alone.
        () => undefined,
      ),
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { parade, refresh };
}
