import { bool, list, num, obj, str, type Obj } from "@/lib/api/parse";

/** The map layers an account keeps. The same ids the map uses. */
export const ACCOUNT_LAYERS = ["parade", "business", "stage", "servicio"] as const;
export type AccountLayer = (typeof ACCOUNT_LAYERS)[number];

export const ACCOUNT_ALERT_MINUTES = [5, 10, 15] as const;

export interface Preferences {
  /** Minutes before the parade arrives to be told; `null`: no alert. */
  alertMinutes: (typeof ACCOUNT_ALERT_MINUTES)[number] | null;
  layers: AccountLayer[];
  crowd: boolean;
}

export interface Account {
  id: string;
  name: string;
  phone: string;
  preferences: Preferences;
}

export interface AccountSession {
  token: string;
  expiresAt: number;
  account: Account;
}

function parsePreferences(o: Obj): Preferences {
  const minutes = o.alertMinutes;
  if (minutes !== null && !ACCOUNT_ALERT_MINUTES.some((m) => m === minutes)) {
    throw new Error("Invalid API response: unknown alertMinutes.");
  }
  return {
    alertMinutes: minutes as Preferences["alertMinutes"],
    // A layer this version of the web does not know is left out, not an error.
    layers: list(o.layers, "layers").filter((l): l is AccountLayer => ACCOUNT_LAYERS.some((known) => known === l)),
    crowd: bool(o, "crowd"),
  };
}

export function parseAccount(json: unknown): Account {
  const o = obj(json, "the account");
  return {
    id: str(o, "id"),
    name: str(o, "name"),
    phone: str(o, "phone"),
    preferences: parsePreferences(obj(o.preferences, "preferences")),
  };
}

export function parseAccountSession(json: unknown): AccountSession {
  const o = obj(json, "the account session");
  return { token: str(o, "token"), expiresAt: num(o, "expiresAt"), account: parseAccount(o.account) };
}
