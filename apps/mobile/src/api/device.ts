import { obj, str } from "@onde/core/api/parse";

import { getApi } from "@/api/client";
import { readStored, writeStored } from "@/storage";

// The anonymous id the backend signs for this phone: the crowd map counts
// phones with it, never people.
const KEY = "onde:signed-device";

let inFlight: Promise<string | null> | null = null;

const isString = (v: unknown): v is string => typeof v === "string";

export function getDevice(): Promise<string | null> {
  const saved = readStored(KEY, isString);
  if (saved) return Promise.resolve(saved);
  return (inFlight ??= getApi("/api/device", (json) => str(obj(json, "the device"), "device"), { method: "POST" })
    .then((device) => {
      writeStored(KEY, device);
      return device;
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    }));
}

export function forgetDevice() {
  writeStored(KEY, null);
}
