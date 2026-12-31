"use client";

import { useState } from "react";

import { useLanguage } from "@/lib/i18n";
import { isIos } from "@/lib/platform";
import { walkingDirectionsUrl, type Destination } from "@onde/core/directions";

const MAPS = [
  { id: "apple", name: "Apple Maps" },
  { id: "google", name: "Google Maps" },
] as const;

const LOOK =
  "pointer-events-auto flex h-11 items-center gap-2 rounded-[22px] bg-ink px-4 text-sm font-bold text-paper shadow-[0_6px_16px_-4px_rgba(0,0,0,0.4)] active:opacity-90";

/**
 * Walking directions to the parade. A browser cannot tell which maps apps an
 * iPhone has (Apple Maps can be deleted), so there the person picks one.
 */
export function TakeMeButton({ to }: { to: Destination }) {
  const { t } = useLanguage();
  const [choosing, setChoosing] = useState(false);

  const content = (
    <>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--color-head)" aria-hidden>
        <path d="M6 3l12 9-12 9z" />
      </svg>
      {t("map.takeMe")}
    </>
  );

  if (!isIos()) {
    return (
      <a href={walkingDirectionsUrl(to, "google")} target="_blank" rel="noopener noreferrer" className={LOOK}>
        {content}
      </a>
    );
  }

  return (
    <>
      {choosing && (
        <div className="pointer-events-auto flex gap-2">
          {MAPS.map((m) => (
            <a
              key={m.id}
              href={walkingDirectionsUrl(to, m.id)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setChoosing(false)}
              className="flex h-11 items-center rounded-[22px] border-[1.5px] border-line-2 bg-white px-4 text-sm font-bold text-ink shadow-[0_6px_16px_-6px_rgba(0,0,0,0.3)] active:bg-paper-2"
            >
              {m.name}
            </a>
          ))}
        </div>
      )}
      <button type="button" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)} className={LOOK}>
        {content}
      </button>
    </>
  );
}
