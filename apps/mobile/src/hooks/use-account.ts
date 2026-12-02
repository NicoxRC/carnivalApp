import type { Account } from "@onde/core/api/accounts";
import { useSyncExternalStore } from "react";

import { deleteMyAccount, forgetAccount, readMyAccount } from "@/api/account";

// The account of this phone, shared by the Account tab and the onboarding: it
// lives outside React so both see the same one.

export type AccountState =
  | { state: "loading" }
  | { state: "out" }
  | { state: "in"; account: Account }
  /** There is a session but the backend cannot be reached: the app keeps working without it. */
  | { state: "offline" };

let snapshot: AccountState = { state: "loading" };
const listeners = new Set<() => void>();

function publish(next: AccountState) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Reads the account the phone has a session for. */
export function loadAccount(): Promise<void> {
  return readMyAccount().then(
    (found) => publish(found ? { state: "in", account: found } : { state: "out" }),
    () => publish({ state: "offline" }),
  );
}

export function accountLoggedIn(account: Account) {
  publish({ state: "in", account });
}

export async function logOut() {
  await forgetAccount();
  publish({ state: "out" });
}

/** Deletes the account on the backend. Throws if it could not. */
export async function deleteAccount() {
  await deleteMyAccount();
  publish({ state: "out" });
}

/** Back to the start, for tests. */
export function resetAccount() {
  snapshot = { state: "loading" };
}

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribe, () => snapshot);
}
