import type { SessionUser } from "@onde/core/api/auth";
import { useSyncExternalStore } from "react";

import { forgetTeamSession, readTeamUser } from "@/api/team";

// The team's session of this phone. It lives outside React because reporting
// goes on with no screen open, and it is what finds out that it expired.

export type TeamState =
  | { state: "loading" }
  | { state: "out"; expired: boolean }
  | { state: "offline" }
  | { state: "in"; user: SessionUser };

let snapshot: TeamState = { state: "loading" };
const listeners = new Set<() => void>();

function publish(next: TeamState) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function loadTeam(): Promise<void> {
  return readTeamUser().then(
    (user) => publish(user ? { state: "in", user } : { state: "out", expired: false }),
    () => publish({ state: "offline" }),
  );
}

export function teamLoggedIn(user: SessionUser) {
  publish({ state: "in", user });
}

export async function leaveTeam({ expired = false } = {}) {
  await forgetTeamSession();
  publish({ state: "out", expired });
}

/** Back to the start, for tests. */
export function resetTeam() {
  snapshot = { state: "loading" };
}

export function useTeam(): TeamState {
  return useSyncExternalStore(subscribe, () => snapshot);
}
