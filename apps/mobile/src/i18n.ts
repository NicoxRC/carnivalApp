import { getLocales } from "expo-localization";
import { useCallback, useSyncExternalStore } from "react";

import { translate, type Language, type Translator } from "@onde/core/i18n-texts";

export type { Language, TextKey, Translator } from "@onde/core/i18n-texts";

// The phone's language decides until the person picks one. Keeping that choice
// after the app closes is part of the Account screen.
export function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === "es" ? "es" : "en";
}

const listeners = new Set<() => void>();
let current: Language | null = null;

function read(): Language {
  return (current ??= deviceLanguage());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setLanguage(language: Language) {
  current = language;
  listeners.forEach((listener) => listener());
}

export function useLanguage(): { language: Language; t: Translator } {
  const language = useSyncExternalStore(subscribe, read);
  const t = useCallback<Translator>((key, vars) => translate(language, key, vars), [language]);
  return { language, t };
}
