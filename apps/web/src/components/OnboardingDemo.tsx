"use client";

import { useEffect, useRef, useState } from "react";

import { shortDistance } from "@onde/core/format";
import { useLanguage, type TextKey, type Translator } from "@/lib/i18n";
import {
  DEMO_BODY,
  DEMO_HEIGHT,
  DEMO_SPEED_KMH,
  DEMO_WIDTH,
  demoEta,
  demoNearest,
  demoPoint,
  demoStretch,
  type DemoEta,
} from "@/lib/onboarding";

type Role = "head" | "middle" | "tail";

const ROLES: { role: Role; color: string }[] = [
  { role: "head", color: "#fd16ba" },
  { role: "middle", color: "#fbb724" },
  { role: "tail", color: "#7e2364" },
];

/** Where the head starts, where it stops creeping, and where the user's dot starts. */
const HEAD_START = 0.3;
const HEAD_END = 0.46;
const USER_START = 0.66;

function Label({ text, at, dx, dy, color }: { text: string; at: number; dx: number; dy: number; color: string }) {
  const [x, y] = demoPoint(at);
  const width = text.length * 7.4 + 16;
  return (
    <g transform={`translate(${(x + dx).toFixed(1)},${(y + dy).toFixed(1)})`} pointerEvents="none">
      <rect x="0" y="-15" width={width} height="24" rx="9" fill="#fff" stroke="rgba(0,0,0,.08)" />
      <text x="8" y="2" fill={color} fontSize="12" fontWeight="800">
        {text}
      </text>
    </g>
  );
}

function etaHeadline(eta: DemoEta, t: Translator) {
  switch (eta.kind) {
    case "arriving":
      return (
        <>
          {t("eta.arriving")}{" "}
          <span className="text-head-text">
            {eta.range.minMin}–{eta.range.maxMin} min
          </span>
        </>
      );
    case "here":
      return <>{t("eta.here")}</>;
    case "head_passed":
      return (
        <>
          {t("eta.headPassed")}
          <span className="text-ink-2">{t("eta.tailAt", { d: shortDistance(eta.tailDistanceM) })}</span>
        </>
      );
    case "all_passed":
      return <>{t("eta.allPassed")}</>;
  }
}

function etaDetail(eta: DemoEta, t: Translator) {
  switch (eta.kind) {
    case "arriving":
      return `${t("eta.d.itIs", { d: shortDistance(eta.distanceM) })}${t("eta.d.measured", {
        v: DEMO_SPEED_KMH.toFixed(1).replace(".", ","),
      })}.`;
    case "here":
      return t("eta.d.youAt", { d: shortDistance(eta.distanceM) });
    case "head_passed":
    case "all_passed":
      return t("eta.d.ahead", { d: shortDistance(eta.headDistanceM) });
  }
}

/**
 * A practice map: the user drags their own dot along a small course and watches
 * the ETA change, with the same wording and rounding as the real one. It is the
 * quickest way to explain what the app does: saying it takes a paragraph, doing
 * it takes one drag.
 */
export function OnboardingDemo() {
  const { t } = useLanguage();
  const [head, setHead] = useState(HEAD_START);
  const [user, setUser] = useState(USER_START);
  const [moved, setMoved] = useState(false);
  const [focus, setFocus] = useState<Role | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  // The parade creeps along on its own, so the ETA is seen to change even if
  // nobody touches anything. Not for people who asked for less motion.
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setHead((h) => (h < HEAD_END ? h + 0.0007 : h)), 100);
    return () => clearInterval(timer);
  }, []);

  const moveTo = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const k = DEMO_WIDTH / box.width;
    setUser(demoNearest((e.clientX - box.left) * k, (e.clientY - box.top) * k));
    setMoved(true);
  };

  const tail = head - DEMO_BODY;
  const middle = head - DEMO_BODY / 2;
  const eta = demoEta(user, head);
  const [ux, uy] = demoPoint(user);

  return (
    <>
      <div className="relative mt-3.5 overflow-hidden rounded-[22px] bg-paper-2">
        <svg
          ref={svg}
          viewBox={`0 0 ${DEMO_WIDTH} ${DEMO_HEIGHT}`}
          role="img"
          aria-label={t("onb.try.label")}
          className="block h-auto w-full cursor-grab touch-none select-none"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            moveTo(e);
          }}
          onPointerMove={(e) => dragging.current && moveTo(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <g stroke="#dcd9ce" strokeWidth="11" fill="none" strokeLinecap="round">
            <path d="M-10 214 L120 172 L200 244 L360 196" />
            <path d="M62 -10 L92 100 L12 160" />
            <path d="M236 -10 L254 96 L352 128" />
          </g>
          <g stroke="#e8e5db" strokeWidth="5" fill="none">
            <path d="M-10 100 L170 126 L360 60" />
            <path d="M150 280 L172 160 L130 84" />
          </g>

          <polyline points={demoStretch(0, tail)} fill="none" stroke="#cdbb9c" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={demoStretch(head, 1)} fill="none" stroke="#161468" strokeWidth="6" strokeLinecap="round" strokeDasharray="0.1 11" />
          <polyline points={demoStretch(tail, head)} fill="none" stroke="#fd16ba" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />

          {ROLES.map(({ role, color }) => {
            const [x, y] = demoPoint(role === "head" ? head : role === "middle" ? middle : tail);
            return (
              <g key={role} transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`}>
                {focus === role && <circle r={role === "head" ? 26 : 19} fill="none" stroke={color} strokeWidth="3" />}
                <circle r={role === "head" ? 17 : 11} fill={color} stroke="#fff" strokeWidth={role === "head" ? 3.5 : 3} />
                {role === "head" && <path d="M-4.5 -8.5l13 8.5-13 8.5z" fill="#fff" />}
              </g>
            );
          })}

          <g transform={`translate(${ux.toFixed(1)},${uy.toFixed(1)})`} className="cursor-grab">
            <circle r="30" fill="transparent" />
            <circle r="15" fill="rgba(47,155,255,.28)" />
            <circle r="8" fill="#2b35de" stroke="#fff" strokeWidth="3.5" />
          </g>

          <Label text={t("onb.you")} at={user} dx={12} dy={32} color="#2b35de" />
          <Label text={t("onb.head")} at={head} dx={22} dy={-22} color="#161468" />
          {focus === "middle" && <Label text={t("onb.middle")} at={middle} dx={14} dy={-20} color="#8a6a00" />}
          {focus === "tail" && <Label text={t("onb.tail")} at={tail} dx={14} dy={-20} color="#7e2364" />}
        </svg>

        {/* The drag is the main way; this lets someone without a touchscreen or a mouse do it too. */}
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(user * 100)}
          onChange={(e) => {
            setUser(Number(e.target.value) / 100);
            setMoved(true);
          }}
          aria-label={t("onb.try.label")}
          aria-valuetext={`${etaDetail(eta, t)}`}
          className="sr-only"
        />

        {!moved && (
          <p className="pointer-events-none absolute right-3 bottom-2.5 left-3 rounded-xl bg-ink/85 px-3 py-2 text-center text-[13px] font-bold text-white">
            👆 {t("onb.try.hint")}
          </p>
        )}
      </div>

      <div className="mt-3 rounded-[20px] border border-line bg-white px-4 py-3" aria-live="polite">
        <p className="text-[22px] leading-[1.12] font-extrabold tracking-[-0.3px] text-ink">{etaHeadline(eta, t)}</p>
        <p className="mt-1 text-[13.5px] leading-snug text-ink-3">
          {moved && eta.kind === "arriving" ? t("onb.try.done") : etaDetail(eta, t)}
        </p>
      </div>

      <div className="mt-3 flex gap-2" role="group" aria-label={t("onb.try.tap")}>
        {ROLES.map(({ role, color }) => (
          <button
            key={role}
            type="button"
            aria-pressed={focus === role}
            onClick={() => setFocus((f) => (f === role ? null : role))}
            className={`flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] text-sm font-extrabold ${
              focus === role ? "border-ink bg-ink text-paper" : "border-line-2 bg-white text-ink"
            }`}
          >
            <span className="size-[11px] rounded-full" style={{ background: color }} aria-hidden />
            {t(`onb.${role}` as TextKey)}
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-9 text-[13.5px] leading-snug text-ink-2">
        {focus ? t(`onb.try.${focus}` as TextKey) : t("onb.try.tap")}
      </p>
      <p className="text-center text-[11.5px] text-ink-4">{t("onb.try.fast")}</p>
    </>
  );
}
