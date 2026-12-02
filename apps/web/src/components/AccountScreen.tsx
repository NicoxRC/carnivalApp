"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { logInAccount, signUp } from "@/lib/account";
import type { Account, Preferences } from "@onde/core/api/accounts";
import { ApiError } from "@/lib/api/client";
import { setLanguage, useLanguage, type Translator } from "@/lib/i18n";
import { normalizePhone } from "@onde/core/phone";

/** The backend's minimum (`MIN_PASSWORD_LENGTH`). */
export const MIN_PASSWORD = 10;

export type AccountMode = "signup" | "login";

interface Props {
  initialMode: AccountMode;
  /** Right after the onboarding: says "Last step" and can go back to it. */
  firstRun: boolean;
  /** Sent with a new account, so what was chosen in the onboarding is kept. */
  preferences: Preferences;
  onBack?: () => void;
  onDone: (account: Account, mode: AccountMode) => void;
  onGuest: () => void;
}

const FIELD =
  "mt-1.5 h-[52px] w-full rounded-[16px] border-[1.5px] bg-white px-4 text-[16px] text-ink placeholder:text-ink-4 focus:outline-none";
const LABEL = "mt-4 block text-[14px] font-extrabold text-ink";
const PRIMARY =
  "flex h-[54px] w-full items-center justify-center rounded-[17px] bg-ink text-[17px] font-extrabold text-paper active:opacity-90 disabled:bg-line-3 disabled:text-white";
const SECONDARY =
  "flex h-[50px] w-full items-center justify-center rounded-[17px] border-[1.5px] border-line-2 bg-white text-base font-extrabold text-ink active:bg-paper-2";

/** What to say when the backend says no, in the language of the screen. */
function failureText(failure: unknown, mode: AccountMode, t: Translator, spanish: boolean): string {
  if (!(failure instanceof ApiError)) return t("acc.offline");
  if (mode === "login" && failure.status === 401) return t("acc.wrong");
  if (failure.status === 409) return t("acc.taken");
  if (failure.status === 429) return t("acc.tooMany");
  // The backend's own messages are in Spanish: shown as they come only in Spanish.
  if (failure.status === 400 && spanish && !failure.message.startsWith("Error ")) return failure.message;
  return t("acc.failed");
}

function Eye({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {open ? null : <path d="M4 4l16 16" />}
    </svg>
  );
}

/**
 * Create an account, log in, or go on as a guest. The account is optional: the
 * guest button is always there, and nothing in the app needs an account.
 */
export function AccountScreen({ initialMode, firstRun, preferences, onBack, onDone, onGuest }: Props) {
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<AccountMode>(initialMode);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    setError(null);
  }, [mode]);

  const signup = mode === "signup";
  const normalized = normalizePhone(phone);
  const phoneError = phoneTouched && phone.trim() !== "" && normalized === null;
  const missing = Math.max(0, MIN_PASSWORD - password.length);
  const ready = signup
    ? name.trim() !== "" && normalized !== null && missing === 0 && accepted
    : normalized !== null && password !== "";

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneTouched(true);
    if (!ready || busy || normalized === null) return;
    setBusy(true);
    setError(null);
    try {
      const account = signup
        ? await signUp({ name: name.trim(), phone: normalized, password, preferences })
        : await logInAccount(normalized, password);
      onDone(account, mode);
    } catch (failure) {
      setError(failureText(failure, mode, t, language === "es"));
    } finally {
      setBusy(false);
    }
  };

  const fieldTone = (bad: boolean) => (bad ? "border-alert" : "border-line-2 focus:border-ink");

  return (
    <div className="pt-safe pb-safe flex h-full flex-col overflow-y-auto bg-paper-3 px-[22px]">
      <div className="relative flex min-h-[34px] shrink-0 items-center justify-center">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={t("onb.back")}
            className="absolute left-0 grid size-[34px] place-items-center rounded-full bg-ink/[0.07]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
        ) : null}
        {firstRun ? <p className="text-[13px] font-bold text-ink-3">{t("acc.lastStep")}</p> : null}
        <div className="absolute right-0 inline-flex rounded-[12px] bg-ink/[0.07] p-[3px]" role="group" aria-label={t("onb.language")}>
          {(["es", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={language === l}
              onClick={() => setLanguage(l)}
              className={`rounded-[9px] px-2.5 py-1.5 text-[12.5px] ${language === l ? "bg-white font-extrabold text-ink shadow-sm" : "font-bold text-ink-3"}`}
            >
              {l === "es" ? "ES" : "EN"}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={send} noValidate className="flex flex-1 flex-col">
        <h1 ref={heading} tabIndex={-1} className="display-font mt-4 text-[29px] leading-[1.06] text-ink outline-none">
          {t(signup ? "acc.signup.title" : "acc.login.title")}
        </h1>
        <p className="mt-2.5 text-[15.5px] leading-[1.4] text-ink-2">{t(signup ? "acc.signup.text" : "acc.login.text")}</p>

        {signup ? (
          <>
            <label className={LABEL} htmlFor="account-name">
              {t("acc.name")}
            </label>
            <input
              id="account-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={80}
              className={`${FIELD} ${fieldTone(false)}`}
            />
          </>
        ) : null}

        <label className={LABEL} htmlFor="account-phone">
          {t("acc.phone")}
        </label>
        <input
          id="account-phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          onBlur={() => setPhoneTouched(true)}
          autoComplete="tel"
          placeholder="300 123 4567"
          aria-invalid={phoneError}
          aria-describedby={phoneError ? "account-phone-error" : undefined}
          className={`${FIELD} ${fieldTone(phoneError)}`}
        />
        {phoneError ? (
          <p id="account-phone-error" className="mt-1.5 text-[13px] font-bold text-alert">
            {t("acc.phone.invalid")}
          </p>
        ) : null}

        <label className={LABEL} htmlFor="account-password">
          {t("acc.password")}
        </label>
        <div className="relative">
          <input
            id="account-password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
            aria-describedby={signup ? "account-password-meter" : undefined}
            className={`${FIELD} ${fieldTone(false)} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={t(showPassword ? "acc.password.hide" : "acc.password.show")}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-3"
          >
            <Eye open={!showPassword} />
          </button>
        </div>
        {signup ? (
          <div className="mt-2 flex items-center gap-3" id="account-password-meter" aria-live="polite">
            <span className="h-1 w-[116px] overflow-hidden rounded-full bg-line" aria-hidden>
              <span
                className={`block h-full rounded-full transition-all ${missing === 0 ? "bg-ok" : "bg-alert"}`}
                style={{ width: `${Math.min(1, password.length / MIN_PASSWORD) * 100}%` }}
              />
            </span>
            <span className="text-[12.5px] text-ink-3">
              {missing === 0
                ? t("acc.password.ok")
                : missing === 1
                  ? t("acc.password.missingOne")
                  : t("acc.password.missing", { n: missing })}
            </span>
          </div>
        ) : null}

        {signup ? (
          <label className="mt-4 flex items-start gap-3 text-[14px] leading-[1.35] text-ink-2">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 size-[22px] shrink-0 accent-[var(--color-ink)]"
            />
            <span>
              {t("acc.privacy.accept")}{" "}
              <Link href="/privacy" target="_blank" className="font-bold text-ink underline underline-offset-2">
                {t("acc.privacy.read")}
              </Link>
            </span>
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-[12px] bg-[#fdecea] px-3.5 py-2.5 text-[14px] font-bold text-alert">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={!ready || busy} className={`${PRIMARY} mt-5`}>
          {busy ? t(signup ? "acc.creating" : "acc.entering") : t(signup ? "acc.create" : "acc.enter")}
        </button>

        <div className="my-4 flex items-center gap-3 text-[13px] text-ink-4" aria-hidden>
          <span className="h-px flex-1 bg-line-2" />
          {t("acc.or")}
          <span className="h-px flex-1 bg-line-2" />
        </div>

        <button type="button" onClick={onGuest} className={SECONDARY}>
          {t("acc.guest")}
        </button>

        <div className="min-h-4 flex-1" />

        <p className="pb-4 text-center text-[14px] text-ink-3">
          {t(signup ? "acc.haveAccount" : "acc.noAccount")}{" "}
          <button
            type="button"
            onClick={() => setMode(signup ? "login" : "signup")}
            className="font-extrabold text-ink underline underline-offset-2"
          >
            {t(signup ? "acc.haveAccount.go" : "acc.noAccount.go")}
          </button>
        </p>
      </form>
    </div>
  );
}
