"use client";

import Link from "next/link";
import { useEffect } from "react";

import { setLanguage, useLanguage, type TextKey } from "@/lib/i18n";

export interface MenuLayer {
  id: string;
  key: TextKey;
  color: string;
  active: boolean;
}

interface Props {
  layers: MenuLayer[];
  crowdActive: boolean;
  onToggleLayer: (id: string) => void;
  onToggleCrowd: () => void;
  onClose: () => void;
}

/**
 * The map's menu: what to show on the map, the language and the privacy page.
 *
 * It replaces the row of layer buttons that used to sit on top of the map: on a
 * phone that row (plus the title card and the notice under it) took a third of
 * the visible map. Here the same switches only take space while they are being used.
 */
function Switch({
  label,
  checked,
  onChange,
  marker,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  marker: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="flex h-11 w-full items-center gap-3 text-left"
    >
      <span className="grid size-3 shrink-0 place-items-center" aria-hidden>
        {marker}
      </span>
      <span className="flex-1 text-[15px] font-bold text-ink">{label}</span>
      <span
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? "bg-ink" : "bg-line-3"}`}
        aria-hidden
      >
        <span
          className={`absolute top-[3px] size-[18px] rounded-full bg-white transition-all ${
            checked ? "right-[3px]" : "left-[3px]"
          }`}
        />
      </span>
    </button>
  );
}

export function MapMenu({ layers, crowdActive, onToggleLayer, onToggleCrowd, onClose }: Props) {
  const { language, t } = useLanguage();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label={t("map.menu")}
      className="w-[262px] rounded-[20px] bg-white px-4 pt-3 pb-2 shadow-[0_14px_36px_-10px_rgba(0,0,0,0.4)]"
    >
      <p className="pb-1 text-[11px] font-extrabold tracking-[1.4px] text-ink-3 uppercase">{t("menu.layers")}</p>

      {layers.map((l) => (
        <Switch
          key={l.id}
          label={t(l.key)}
          checked={l.active}
          onChange={() => onToggleLayer(l.id)}
          marker={
            l.id === "parade" ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill={l.color}>
                <path d="M6 3l12 9-12 9z" />
              </svg>
            ) : (
              <span className="size-2.5 rounded-full" style={{ background: l.color }} />
            )
          }
        />
      ))}
      <Switch
        label={t("layer.crowd")}
        checked={crowdActive}
        onChange={onToggleCrowd}
        marker={<span className="size-2.5 rounded-full" style={{ background: "#c0271b" }} />}
      />

      <div className="my-1.5 h-px bg-line" aria-hidden />

      <button
        type="button"
        onClick={() => setLanguage(language === "es" ? "en" : "es")}
        className="flex h-11 w-full items-center text-left text-[15px] font-bold text-ink"
      >
        <span className="flex-1">{t("menu.language")}</span>
        <span className="font-semibold text-ink-3">{language === "es" ? "Español" : "English"} ›</span>
      </button>
      <Link href="/privacy" className="flex h-11 items-center text-[15px] font-bold text-ink">
        {t("menu.privacy")}
      </Link>
    </div>
  );
}
