import { parseSession, parseSessionUser, type SessionUser } from "@onde/core/api/auth";
import * as SecureStore from "expo-secure-store";

import { ApiError, requestApi } from "@/api/client";

// The team's session (email and password), apart from the public's account: a
// public account never has the team's permissions.

const KEY = "onde.team";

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

/** The session's token, `null` without one. Throws if the secure storage cannot be read: that is not "no session". */
async function readTeamToken(now = Date.now()): Promise<string | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  try {
    const stored: unknown = JSON.parse(raw);
    return isStored(stored) && stored.expiresAt > now ? stored.token : null;
  } catch {
    return null;
  }
}

export async function forgetTeamSession() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {}
}

export async function logInTeam(email: string, password: string): Promise<SessionUser> {
  const r = await requestApi("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const { token, expiresAt, user } = parseSession(await r.json());
  await SecureStore.setItemAsync(KEY, JSON.stringify({ token, expiresAt }), {
    // By default iOS hides it while the phone is locked, which is exactly when
    // the reporter carries it in a pocket and it still has to send.
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return user;
}

export async function teamRequest(path: string, init?: RequestInit): Promise<Response> {
  const token = await readTeamToken();
  if (!token) throw new ApiError(401, "Tu sesión venció. Entrá otra vez.");
  return requestApi(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } });
}

/** Who the session belongs to, `null` without one. Throws when the backend cannot be reached. */
export async function readTeamUser(): Promise<SessionUser | null> {
  if (!(await readTeamToken())) return null;
  try {
    return parseSessionUser(await (await teamRequest("/api/auth/me")).json());
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    await forgetTeamSession();
    return null;
  }
}
