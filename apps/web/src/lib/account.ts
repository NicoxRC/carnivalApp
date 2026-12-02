import { parseAccount, parseAccountSession, type Account, type Preferences } from "@onde/core/api/accounts";
import { ApiError, requestApi } from "@/lib/api/client";

/**
 * The public's optional account. Apart from the team's session (`session.ts`):
 * another token, another key, other routes. A guest leaves no trace here except
 * a flag that lives as long as the tab, so the app asks again next time it opens.
 */

const KEY = "sed:account";
const GUEST_KEY = "sed:guest";

interface Stored {
  token: string;
  expiresAt: number;
}

export function readAccountToken(now = Date.now()): string | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null;
    if (stored && typeof stored.token === "string" && stored.expiresAt > now) return stored.token;
  } catch {}
  return null;
}

function keep(token: string, expiresAt: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, expiresAt }));
  } catch {}
}

export function forgetAccount() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

export function isGuest(): boolean {
  try {
    return sessionStorage.getItem(GUEST_KEY) === "1";
  } catch {
    return false;
  }
}

export function setGuest(guest: boolean) {
  try {
    if (guest) sessionStorage.setItem(GUEST_KEY, "1");
    else sessionStorage.removeItem(GUEST_KEY);
  } catch {}
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export async function signUp(input: {
  name: string;
  phone: string;
  password: string;
  preferences: Preferences;
}): Promise<Account> {
  const r = await requestApi("/api/accounts", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ ...input, acceptsPrivacy: true }),
  });
  const session = parseAccountSession(await r.json());
  keep(session.token, session.expiresAt);
  return session.account;
}

export async function logInAccount(phone: string, password: string): Promise<Account> {
  const r = await requestApi("/api/accounts/login", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ phone: phone.trim(), password }),
  });
  const session = parseAccountSession(await r.json());
  keep(session.token, session.expiresAt);
  return session.account;
}

async function accountRequest(path: string, init?: RequestInit): Promise<Response> {
  const token = readAccountToken();
  if (!token) throw new ApiError(401, "Tu sesión venció. Entrá otra vez.");
  try {
    return await requestApi(path, {
      cache: "no-store",
      ...init,
      headers: { ...init?.headers, Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) forgetAccount();
    throw error;
  }
}

/** The account of this phone, `null` without one. Throws when the backend cannot be reached. */
export async function readMyAccount(): Promise<Account | null> {
  if (!readAccountToken()) return null;
  try {
    return parseAccount(await (await accountRequest("/api/accounts/me")).json());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function savePreferences(preferences: Preferences): Promise<Account> {
  const r = await accountRequest("/api/accounts/me", {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify({ preferences }),
  });
  return parseAccount(await r.json());
}

export async function deleteMyAccount(): Promise<void> {
  await accountRequest("/api/accounts/me", { method: "DELETE" });
  forgetAccount();
}
