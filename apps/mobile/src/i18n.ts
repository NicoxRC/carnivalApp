import { getLocales } from "expo-localization";
import { useCallback, useSyncExternalStore } from "react";

import { translate, type Language, type Translator } from "@onde/core/i18n-texts";

import { readStored, writeStored } from "@/storage";

export type { Language, TextKey, Translator } from "@onde/core/i18n-texts";

// The phone's language decides until the person picks one; their choice is kept
// on the phone, so it is still there after the app closes.
export function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === "es" ? "es" : "en";
}

const KEY = "onde:language";

const isLanguage = (value: unknown): value is Language => value === "es" || value === "en";

const listeners = new Set<() => void>();
let current: Language | null = null;

function read(): Language {
  return (current ??= readStored(KEY, isLanguage) ?? deviceLanguage());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setLanguage(language: Language) {
  current = language;
  writeStored(KEY, language);
  listeners.forEach((listener) => listener());
}

/** Forgets the language in memory, so the next read comes from the phone again. For tests. */
export function resetLanguage() {
  current = null;
}

export function useLanguage(): { language: Language; t: Translator } {
  const language = useSyncExternalStore(subscribe, read);
  const t = useCallback<Translator>((key, vars) => translate(language, key, vars), [language]);
  return { language, t };
}
