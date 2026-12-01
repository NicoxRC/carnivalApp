import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useAccount } from "@/lib/hooks/useAccount";
import { json, mockFetch } from "@/test/api";

const ACCOUNT = {
  id: "a1",
  name: "Camila",
  phone: "+573001234567",
  preferences: { alertMinutes: 10, layers: ["parade", "business"], crowd: true },
};

function keepSession() {
  localStorage.setItem("sed:account", JSON.stringify({ token: "jwt", expiresAt: Date.now() + 60_000 }));
}

describe("useAccount", () => {
  afterEach(() => sessionStorage.clear());

  it("without a session asks, and a guest is only a guest for this visit", async () => {
    const calls = mockFetch(() => json({}));
    const { result } = renderHook(() => useAccount());

    await waitFor(() => expect(result.current.account).toEqual({ state: "out" }));
    // Nothing to ask the backend without a token.
    expect(calls).toHaveLength(0);

    act(() => result.current.continueAsGuest());
    expect(result.current.account).toEqual({ state: "guest" });
    expect(sessionStorage.getItem("sed:guest")).toBe("1");
    expect(localStorage.getItem("sed:guest")).toBeNull();
  });

  it("finds the account of this phone, and logging out forgets it", async () => {
    keepSession();
    const calls = mockFetch(() => json(ACCOUNT));
    const { result } = renderHook(() => useAccount());

    await waitFor(() => expect(result.current.account).toEqual({ state: "in", account: ACCOUNT }));
    expect(calls[0].path).toBe("/api/accounts/me");
    expect(calls[0].headers.get("Authorization")).toBe("Bearer jwt");

    act(() => result.current.logOut());
    expect(result.current.account).toEqual({ state: "out" });
    expect(localStorage.getItem("sed:account")).toBeNull();
  });

  it("an expired or deleted account goes back to asking", async () => {
    keepSession();
    mockFetch(() => json({ error: "Hace falta iniciar sesión." }, 401));
    const { result } = renderHook(() => useAccount());

    await waitFor(() => expect(result.current.account).toEqual({ state: "out" }));
    expect(localStorage.getItem("sed:account")).toBeNull();
  });

  it("without signal keeps nobody off the map", async () => {
    keepSession();
    mockFetch(() => Promise.reject(new TypeError("offline")));
    const { result } = renderHook(() => useAccount());

    await waitFor(() => expect(result.current.account).toEqual({ state: "offline" }));
    expect(localStorage.getItem("sed:account")).not.toBeNull();
  });

  it("deletes the account on the backend", async () => {
    keepSession();
    const calls = mockFetch((url, init) => (init.method === "DELETE" ? json(null, 204) : json(ACCOUNT)));
    const { result } = renderHook(() => useAccount());
    await waitFor(() => expect(result.current.account.state).toBe("in"));

    await act(() => result.current.remove());

    expect(calls.at(-1)).toMatchObject({ method: "DELETE", path: "/api/accounts/me" });
    expect(result.current.account).toEqual({ state: "out" });
    expect(localStorage.getItem("sed:account")).toBeNull();
  });
});
