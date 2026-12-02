import "expo-sqlite/localStorage/install";

// What the app keeps on the phone between launches (the person's spot, the
// layers they chose...): small values as JSON, in the `localStorage` that
// expo-sqlite provides. A value that cannot be read is as if it was not there.

export function readStored<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
