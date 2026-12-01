"use client";

import { useEffect, useRef } from "react";

import { useLanguage, type TextKey } from "@/lib/i18n";
import type { OnboardingResult } from "@/lib/onboarding";

const LAYER_NAMES: Record<string, TextKey> = {
  parade: "layer.parade",
  business: "layer.businesses",
  stage: "layer.stages",
  servicio: "layer.services",
};

interface Props {
  /** The account's name; `null` for a guest. */
  name: string | null;
  result: OnboardingResult;
  onGo: () => void;
}

/** The end of the first run: a summary of what the map starts with. */
export function AllSet({ name, result, onGo }: Props) {
  const { t } = useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const layers = [
    ...result.layers.flatMap((l) => (LAYER_NAMES[l] ? [t(LAYER_NAMES[l])] : [])),
    ...(result.crowd ? [t("layer.crowd")] : []),
  ].join(", ");
  const location = t(
    result.location === "gps" ? "allset.loc.gps" : result.location === "manual" ? "allset.loc.manual" : "allset.loc.none",
  );
  const alert = result.alertMinutes ? t("allset.alert.on", { n: result.alertMinutes }) : t("allset.alert.off");

  const rows: [TextKey, string][] = [
    ["allset.map", layers],
    ["allset.location", location],
    ["allset.alert", alert],
  ];

  return (
    <div className="pt-safe pb-safe flex h-full flex-col overflow-y-auto bg-paper-3 px-[22px]">
      <div className="flex flex-1 flex-col items-center pt-14 text-center">
        <span className="grid size-[88px] place-items-center rounded-full bg-ok text-white" aria-hidden>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12l5 5L20 6" />
          </svg>
        </span>
        <h1 ref={heading} tabIndex={-1} className="display-font mt-6 text-[29px] leading-[1.06] text-ink outline-none">
          {name ? t("allset.title", { name: name.split(" ")[0] }) : t("allset.titleGuest")}
        </h1>
        <p className="mt-2.5 text-[15.5px] text-ink-2">{t("allset.text")}</p>

        <dl className="mt-6 w-full rounded-[22px] border border-line bg-white px-4 py-1 text-left">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-3 border-b border-line py-3 last:border-b-0">
              <dt className="w-[100px] shrink-0 text-[14px] font-extrabold text-ink">{t(label)}</dt>
              <dd className="text-[14px] text-ink-2">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="shrink-0 pt-6 pb-3">
        <button
          type="button"
          onClick={onGo}
          className="flex h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-middle text-[19px] font-extrabold text-ink shadow-[0_12px_24px_-10px_rgba(22,20,104,0.5)] active:opacity-90"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M6 3l12 9-12 9z" />
          </svg>
          {t("onb.finish")}
        </button>
      </div>
    </div>
  );
}
