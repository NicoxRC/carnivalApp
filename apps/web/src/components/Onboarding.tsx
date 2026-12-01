"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AppIcon, Wordmark } from "@/components/Brand";
import { OnboardingDemo } from "@/components/OnboardingDemo";
import { setLanguage, useLanguage, type TextKey } from "@/lib/i18n";
import {
  ALERT_MINUTES,
  INTERESTS,
  layersFor,
  saveWantedAlert,
  type AlertMinutes,
  type Interest,
  type LocationChoice,
  type OnboardingResult,
} from "@/lib/onboarding";

interface Props {
  /** For the sample notification in the alerts screen. */
  paradeName: string;
  /** Asks the browser for the user's location (the same call the map's button makes). */
  onRequestLocation: () => void;
  onFinish: (result: OnboardingResult) => void;
  /** Leave the onboarding without answering anything. */
  onSkip: () => void;
}

const STEPS = 5;
const LAST = STEPS - 1;

const PRIMARY =
  "flex h-[54px] w-full items-center justify-center gap-2.5 rounded-[17px] bg-ink text-[17px] font-extrabold text-paper active:opacity-90";
const SECONDARY =
  "flex h-[50px] w-full items-center justify-center rounded-[17px] border-[1.5px] border-line-2 bg-white text-base font-extrabold text-ink active:bg-paper-2";
const TITLE = "display-font mt-4 text-[29px] leading-[1.06] text-ink";
const LEAD = "mt-2.5 text-[15.5px] leading-[1.4] text-ink-2";

const INTEREST_VIEW: Record<Interest, { bg: string; icon: React.ReactNode }> = {
  business: {
    bg: "#dcf1ee",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2fa898" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9h16v10H4zM4 9l1.5-5h13L20 9M9 19v-5h6v5" />
      </svg>
    ),
  },
  stage: {
    bg: "#f6e6ee",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e43c2f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 18V9l8-5 8 5v9z" />
      </svg>
    ),
  },
  crowd: {
    bg: "#fbe9e7",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#c0271b" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="9" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.2" />
        <path d="M3 19c0-3 2.7-5 6-5s6 2 6 5" />
        <path d="M16 14c2.5 0 5 1.6 5 5" />
      </svg>
    ),
  },
};

function Check({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="M4 12l5 5L20 6" />
    </svg>
  );
}

/**
 * The first-run flow: welcome, a practice you can drag, what to see first, where
 * to wait, and whether to be told when the parade is close. Every screen after
 * the welcome can be skipped; skipping goes on to the account step with the defaults.
 *
 * It asks for permissions only after saying why, and only from a tap: the
 * location when "use my location" is pressed, the notifications when the flow
 * ends with the alert switched on.
 */
export function Onboarding({ paradeName, onRequestLocation, onFinish, onSkip }: Props) {
  const { language, t } = useLanguage();
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [location, setLocation] = useState<LocationChoice>(null);
  const [alertOn, setAlertOn] = useState(true);
  const [minutes, setMinutes] = useState<AlertMinutes>(10);
  const heading = useRef<HTMLHeadingElement>(null);

  // A new screen starts at its title: keyboard and screen reader users would otherwise stay on a button that is gone.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const toggleInterest = (i: Interest) =>
    setInterests((now) => (now.includes(i) ? now.filter((x) => x !== i) : [...now, i]));

  const finish = async () => {
    if (alertOn && typeof Notification !== "undefined") {
      try {
        // The permission is asked here, from the tap that ends the flow.
        if ((await Notification.requestPermission()) === "granted") saveWantedAlert(minutes);
      } catch {}
    }
    onFinish({ layers: layersFor(interests), crowd: interests.includes("crowd"), location, alertMinutes: alertOn ? minutes : null });
  };

  /* --------------------------------- Welcome --------------------------------- */

  if (step === 0) {
    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-brand">
        <svg
          className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 opacity-90"
          width="420"
          height="300"
          viewBox="0 0 420 300"
          fill="none"
          aria-hidden
        >
          <g stroke="#3d48f0" strokeWidth="18" strokeLinecap="round">
            <line x1="30" y1="10" x2="150" y2="130" />
            <line x1="110" y1="-20" x2="170" y2="110" />
            <line x1="210" y1="-30" x2="210" y2="100" />
            <line x1="310" y1="-20" x2="250" y2="110" />
            <line x1="390" y1="10" x2="270" y2="130" />
          </g>
        </svg>

        <div className="pt-safe relative flex flex-1 flex-col overflow-y-auto px-7 pb-8">
          <div className="flex flex-1 flex-col items-center justify-center pt-16 text-center">
            <p className="text-xs font-extrabold tracking-[2.4px] text-[#d4d7ff] uppercase">{t("home.about")}</p>
            <AppIcon size={72} className="mt-4" />
            <h1 ref={heading} tabIndex={-1} className="mt-4 text-[76px] text-white outline-none">
              <Wordmark />
            </h1>
            <p className="mt-4 max-w-[300px] text-[17px] leading-normal text-[#eef0ff]">{t("home.text")}</p>

            <div className="mt-6 inline-flex rounded-[14px] bg-white/15 p-1" role="group" aria-label={t("onb.language")}>
              {(["es", "en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={language === l}
                  onClick={() => setLanguage(l)}
                  className={`rounded-[10px] px-[18px] py-[9px] text-sm ${
                    language === l ? "bg-paper font-extrabold text-ink" : "font-bold text-[#eef0ff]"
                  }`}
                >
                  {l === "es" ? "Español" : "English"}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-6">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-middle text-[19px] font-extrabold text-ink shadow-[0_12px_24px_-10px_rgba(22,20,104,0.5)] active:opacity-90"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M6 3l12 9-12 9z" />
              </svg>
              {t("onb.start")}
            </button>
            <p className="mt-4 text-center text-[13px] text-[#d4d7ff]">
              <Link href="/privacy" className="underline underline-offset-4">
                {t("home.privacy")}
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ The other screens ------------------------------ */

  const last = step === LAST;

  return (
    <div className="pt-safe pb-safe flex h-full flex-col overflow-y-auto bg-paper-3 px-[22px]">
      <div className="flex min-h-[34px] shrink-0 items-center justify-between">
        <button
          type="button"
          onClick={() => setStep(step - 1)}
          aria-label={t("onb.back")}
          className="grid size-[34px] place-items-center rounded-full bg-ink/[0.07]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <div className="flex gap-[7px]" aria-hidden>
          {Array.from({ length: STEPS - 1 }, (_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${i + 1 === step ? "w-[22px] bg-ink" : "w-2 bg-ink/20"}`}
            />
          ))}
        </div>
        <button type="button" onClick={onSkip} className="p-1.5 text-sm font-bold text-ink-3 underline underline-offset-[3px]">
          {t("onb.skip")}
        </button>
      </div>

      <div className="flex flex-1 flex-col">
        {step === 1 && (
          <>
            <h2 ref={heading} tabIndex={-1} className={`${TITLE} outline-none`}>
              {t("onb.try.title")}
            </h2>
            <p className={LEAD}>{t("onb.try.text")}</p>
            <OnboardingDemo />
          </>
        )}

        {step === 2 && (
          <>
            <h2 ref={heading} tabIndex={-1} className={`${TITLE} outline-none`}>
              {t("onb.interests.title")}
            </h2>
            <p className={LEAD}>{t("onb.interests.text")}</p>

            <div className="mt-4 flex flex-col gap-[9px]">
              <div className="flex min-h-[62px] items-center gap-[13px] rounded-[18px] border-[1.5px] border-ink bg-[#fbf7f0] px-3.5 py-2.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ffd9f2]" aria-hidden>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="#fd16ba">
                    <path d="M6 3l12 9-12 9z" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[15.5px] text-ink">{t("onb.i.parade")}</b>
                  <small className="block text-[12.5px] text-ink-3">{t("onb.i.parade.sub")}</small>
                </span>
                <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-ink text-white" aria-hidden>
                  <Check size={14} />
                </span>
              </div>

              {INTERESTS.map((i) => {
                const on = interests.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleInterest(i)}
                    className={`flex min-h-[62px] w-full items-center gap-[13px] rounded-[18px] border-[1.5px] px-3.5 py-2.5 text-left transition-colors ${
                      on ? "border-ink bg-[#fbf7f0]" : "border-line-2 bg-white"
                    }`}
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: INTEREST_VIEW[i].bg }} aria-hidden>
                      {INTEREST_VIEW[i].icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[15.5px] text-ink">{t(`onb.i.${i}` as TextKey)}</b>
                      <small className="block text-[12.5px] text-ink-3">{t(`onb.i.${i}.sub` as TextKey)}</small>
                    </span>
                    <span
                      className={`grid size-[26px] shrink-0 place-items-center rounded-full border-2 transition-colors ${
                        on ? "border-ink bg-ink text-white" : "border-line-2 text-transparent"
                      }`}
                      aria-hidden
                    >
                      <Check size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-center text-[11.5px] text-ink-4" aria-live="polite">
              {t("onb.i.count", { n: 1 + interests.length, total: 1 + INTERESTS.length })}
            </p>
          </>
        )}

        {step === 3 && (
          <>
            <div className="mt-4 grid size-[78px] place-items-center rounded-3xl bg-[#dfe1fb]" aria-hidden>
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#2b35de" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.6" fill="#2b35de" />
              </svg>
            </div>
            <h2 ref={heading} tabIndex={-1} className={`${TITLE} outline-none`}>
              {t("onb.loc.title")}
            </h2>
            <p className={LEAD}>{t("onb.loc.text")}</p>

            <ul className="mt-4 rounded-[22px] border border-line bg-white px-4 py-1">
              {(["onb.loc.r1", "onb.loc.r2", "onb.loc.r3"] as const).map((key) => (
                <li key={key} className="flex items-center gap-3 border-b border-line py-[11px] text-[14.5px] leading-[1.3] text-ink-2 last:border-b-0">
                  <span className="text-ok">
                    <Check />
                  </span>
                  {t(key)}
                </li>
              ))}
            </ul>

            {location !== null && (
              <p role="status" className="mt-4 flex items-center gap-3 rounded-[20px] bg-[#e5f4ec] px-4 py-3.5 text-[15px] leading-[1.3] text-[#0b6e49]">
                <Check size={26} />
                {t(location === "gps" ? "onb.loc.gpsDone" : "onb.loc.manualDone")}
              </p>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <h2 ref={heading} tabIndex={-1} className={`${TITLE} outline-none`}>
              {t("onb.alert.title")}
            </h2>
            <p className={LEAD}>{t("onb.alert.text")}</p>

            <div className="mt-4 flex items-center gap-3 rounded-[22px] border border-line bg-white px-4 py-3.5">
              <span className="flex-1 text-base font-extrabold text-ink" id="alert-switch-label">
                {t("onb.alert.switch")}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={alertOn}
                aria-labelledby="alert-switch-label"
                onClick={() => setAlertOn((v) => !v)}
                className={`relative h-[30px] w-[52px] shrink-0 rounded-full transition-colors ${alertOn ? "bg-ink" : "bg-line-3"}`}
              >
                <span
                  className={`absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow transition-transform ${alertOn ? "translate-x-[22px]" : ""}`}
                />
              </button>
            </div>

            <div className={`mt-3 flex gap-2 transition-opacity ${alertOn ? "" : "pointer-events-none opacity-35"}`} role="group" aria-label={t("onb.alert.switch")}>
              {ALERT_MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={minutes === m}
                  disabled={!alertOn}
                  onClick={() => setMinutes(m)}
                  className={`flex h-11 flex-1 items-center justify-center rounded-[14px] border-[1.5px] text-sm font-extrabold ${
                    minutes === m ? "border-ink bg-ink text-paper" : "border-line-2 bg-white text-ink"
                  }`}
                >
                  {t("onb.alert.minutes", { n: m })}
                </button>
              ))}
            </div>

            <div
              aria-live="polite"
              className={`mt-3.5 flex gap-[11px] rounded-[20px] border border-line-2 bg-white/90 px-3.5 py-3 shadow-[0_10px_26px_-14px_rgba(0,0,0,0.35)] transition-opacity ${alertOn ? "" : "opacity-30"}`}
            >
              <span className="grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-brand" aria-hidden>
                <span className="size-3 rounded-full bg-paper" />
              </span>
              <span className="min-w-0">
                <b className="block text-sm text-ink">{t("alert.title", { name: paradeName })}</b>
                <span className="mt-px block text-[13.5px] leading-[1.3] text-ink-2">{t("alert.body", { n: minutes })}</span>
              </span>
            </div>

            <details className="mt-3 rounded-2xl border border-line bg-white px-3.5 py-3 text-sm text-ink-2">
              <summary className="cursor-pointer text-[14.5px] font-extrabold text-ink">{t("onb.ios.summary")}</summary>
              <ol className="mt-2 list-decimal pl-5 leading-[1.5]">
                <li>{t("onb.ios.1")}</li>
                <li>{t("onb.ios.2")}</li>
                <li>{t("onb.ios.3")}</li>
              </ol>
              <p className="mt-1.5 text-[12.5px] text-ink-3">{t("onb.ios.note")}</p>
            </details>
          </>
        )}

        <div className="min-h-3 flex-1" />

        <div className="mt-3 flex shrink-0 flex-col gap-[9px] pb-3">
          {step === 3 && location === null ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setLocation("gps");
                  onRequestLocation();
                }}
                className={PRIMARY}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fd16ba" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <circle cx="12" cy="12" r="4" />
                  <line x1="12" y1="2" x2="12" y2="5" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                  <line x1="2" y1="12" x2="5" y2="12" />
                  <line x1="19" y1="12" x2="22" y2="12" />
                </svg>
                {t("map.useLocation")}
              </button>
              <button type="button" onClick={() => setLocation("manual")} className={SECONDARY}>
                {t("onb.loc.mark")}
              </button>
            </>
          ) : (
            <button type="button" onClick={last ? () => void finish() : () => setStep(step + 1)} className={PRIMARY}>
              {t("onb.next")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
