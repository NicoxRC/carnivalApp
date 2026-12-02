"use client";

import { useCallback, useEffect, useState } from "react";

import { deleteMyAccount, forgetAccount, isGuest, readMyAccount, setGuest } from "@/lib/account";
import type { Account } from "@onde/core/api/accounts";

export type AccountState =
  | { state: "loading" }
  /** No account on this phone, and not a guest in this visit: the app asks. */
  | { state: "out" }
  | { state: "guest" }
  | { state: "in"; account: Account }
  /** There is a session but the backend cannot be reached: never keep anyone off the map for that. */
  | { state: "offline" };

export function useAccount() {
  const [account, setAccount] = useState<AccountState>({ state: "loading" });

  useEffect(() => {
    let alive = true;
    readMyAccount()
      .then((found) => {
        if (!alive) return;
        if (found) setAccount({ state: "in", account: found });
        else setAccount(isGuest() ? { state: "guest" } : { state: "out" });
      })
      .catch(() => alive && setAccount({ state: "offline" }));
    return () => {
      alive = false;
    };
  }, []);

  const loggedIn = useCallback((found: Account) => {
    setGuest(false);
    setAccount({ state: "in", account: found });
  }, []);

  const continueAsGuest = useCallback(() => {
    setGuest(true);
    setAccount({ state: "guest" });
  }, []);

  /** Leaves the account and goes back to the account screen. */
  const logOut = useCallback(() => {
    forgetAccount();
    setGuest(false);
    setAccount({ state: "out" });
  }, []);

  /** Deletes the account on the backend. Throws if it could not. */
  const remove = useCallback(async () => {
    await deleteMyAccount();
    setGuest(false);
    setAccount({ state: "out" });
  }, []);

  return { account, loggedIn, continueAsGuest, logOut, remove };
}
