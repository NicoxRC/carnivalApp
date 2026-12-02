import { parseAccount, parseAccountSession, type Account, type Preferences } from "@onde/core/api/accounts";
import * as SecureStore from "expo-secure-store";

import { ApiError, requestApi } from "@/api/client";

// The public's optional account. Its session token lives in the phone's secure
// storage (Keychain on iOS, Keystore on Android), never in plain storage: whoever
// has it can act as the person.

const KEY = "onde.account";

/** The backend's minimum (`MIN_PASSWORD_LENGTH`). */
export const MIN_PASSWORD = 10;

/** What a new account starts with: the parade on the map, no alert, no crowd map. */
export const DEFAULT_PREFERENCES: Preferences = { alertMinutes: null, layers: ["parade"], crowd: false };

interface Stored {
  token: string;
  expiresAt: number;
}

function isStored(value: unknown): value is Stored {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Stored).token === "string" &&
    typeof (value as Stored).expiresAt === "number"
  );
}

export async function readAccountToken(now = Date.now()): Promise<string | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    const stored: unknown = raw ? JSON.parse(raw) : null;
    if (isStored(stored) && stored.expiresAt > now) return stored.token;
  } catch {}
  return null;
}

async function keep(token: string, expiresAt: number) {
  await SecureStore.setItemAsync(KEY, JSON.stringify({ token, expiresAt }));
}

export async function forgetAccount() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {}
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export async function signUp(input: { name: string; phone: string; password: string }): Promise<Account> {
  const r = await requestApi("/api/accounts", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ ...input, preferences: DEFAULT_PREFERENCES, acceptsPrivacy: true }),
  });
  const session = parseAccountSession(await r.json());
  await keep(session.token, session.expiresAt);
  return session.account;
}

export async function logIn(phone: string, password: string): Promise<Account> {
  const r = await requestApi("/api/accounts/login", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ phone: phone.trim(), password }),
  });
  const session = parseAccountSession(await r.json());
  await keep(session.token, session.expiresAt);
  return session.account;
}

async function accountRequest(path: string, init?: RequestInit): Promise<Response> {
  const token = await readAccountToken();
  if (!token) throw new ApiError(401, "Tu sesión venció. Entrá otra vez.");
  try {
    return await requestApi(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) await forgetAccount();
    throw error;
  }
}

/** The account of this phone, `null` without one. Throws when the backend cannot be reached. */
export async function readMyAccount(): Promise<Account | null> {
  if (!(await readAccountToken())) return null;
  try {
    return parseAccount(await (await accountRequest("/api/accounts/me")).json());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function deleteMyAccount(): Promise<void> {
  await accountRequest("/api/accounts/me", { method: "DELETE" });
  await forgetAccount();
}
