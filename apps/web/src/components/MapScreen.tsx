"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AccountScreen } from "@/components/AccountScreen";
import { AllSet } from "@/components/AllSet";
import { Announcements } from "@/components/Announcements";
import { AppIcon } from "@/components/Brand";
import { EtaBar } from "@/components/EtaBar";
import { MapMenu, type MenuLayer } from "@/components/MapMenu";
import { Onboarding } from "@/components/Onboarding";
import type { Framing, MapPoint } from "@/components/ParadeMap";
import { PointCard } from "@/components/PointCard";
import { savePreferences } from "@/lib/account";
import type { Account, Preferences } from "@onde/core/api/accounts";
import { isService } from "@onde/core/businesses";
import { LEVEL_COLOR, BIN_M, MIN_USERS_GLOBAL } from "@onde/core/density";
import { computeEta } from "@onde/core/eta";
import { haversineDistance } from "@onde/core/geo";
import { useAccount } from "@/lib/hooks/useAccount";
import { useBusinesses } from "@/lib/hooks/useBusinesses";
import { useCourse } from "@/lib/hooks/useCourse";
import { useParadeState, useClock } from "@/lib/hooks/useParadeState";
import { useDensity } from "@/lib/hooks/useDensity";
import { useSchedule } from "@/lib/hooks/useSchedule";
import { useUserLocation } from "@/lib/hooks/useUserLocation";
import { useLanguage } from "@/lib/i18n";
import { countMetric } from "@/lib/metrics";
import { SKIPPED_ONBOARDING, saveWantedAlert, type OnboardingResult } from "@/lib/onboarding";
import { MAX_USER_OFFSET_M, nearestWaypoint, projectOnCourse, pointAtMetre, describePosition } from "@onde/core/course";
import type { Business, Course, ParadeState } from "@onde/core/types";

const ParadeMap = dynamic(() => import("@/components/ParadeMap"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-paper-2" />,
});

const LAYERS = [
  { id: "parade", key: "layer.parade", color: "#fd16ba" },
  { id: "business", key: "layer.businesses", color: "#2fa898" },
  { id: "stage", key: "layer.stages", color: "#e43c2f" },
  { id: "servicio", key: "layer.services", color: "#3b3a7a" },
] as const;

type LayerId = (typeof LAYERS)[number]["id"];

const HOME_SEEN_KEY = "sed:home-seen";
// How long the map waits after the last change before saving it to the account.
const SAVE_PREFERENCES_AFTER_MS = 1500;
const OFFER_RADIUS_M = 300;

function offerActive(c: Business, state: ParadeState | null, course: Course | null): boolean {
  if (!c.plan || !c.offer) return false;
  if (c.offerTiming === "always") return true;
  if (!course) return false;
  const front = projectOnCourse(course, c.lat, c.lng).metres;
  const head = state?.positions.head?.metres ?? null;
  const tail = state?.positions.tail?.metres ?? head;
  if (c.offerTiming === "before") return head === null || head < front;
  return tail !== null && tail > front;
}

function preferencesOf(result: OnboardingResult): Preferences {
  return {
    alertMinutes: result.alertMinutes,
    layers: LAYERS.filter((l) => result.layers.includes(l.id)).map((l) => l.id),
    crowd: result.crowd,
  };
}

function samePreferences(a: Preferences, b: Preferences): boolean {
  return (
    a.alertMinutes === b.alertMinutes &&
    a.crowd === b.crowd &&
    a.layers.length === b.layers.length &&
    a.layers.every((l) => b.layers.includes(l))
  );
}

export function MapScreen() {
  const { t } = useLanguage();
  const { state, connection, clockOffsetMs } = useParadeState();
  // The course of the parade the live state is about: read again when it changes.
  const { course, failed: courseFailed, retry: retryCourse } = useCourse(state?.courseId);
  const { location, permission, errorMessage, request, setManual, clearManual } = useUserLocation(course);
  const localClock = useClock(5000);
  const [marking, setMarking] = useState(false);
  const [layers, setLayers] = useState<Set<LayerId>>(new Set<LayerId>(["parade"]));
  const [framing, setFraming] = useState<Framing | null>(null);
  const [homeSeen, setHomeSeen] = useState<boolean | null>(null);
  const [showCrowd, setShowCrowd] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<MapPoint | null>(null);
  const [meetingM, setMeetingM] = useState<number | null>(null);
  // The `?meet=` of a shared link, until the course arrives to check it fits.
  const [sharedMeetingM, setSharedMeetingM] = useState<number | null>(null);
  const [offerDismissed, setOfferDismissed] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showProvisional, setShowProvisional] = useState(false);
  const [etaOpen, setEtaOpen] = useState(false);
  const businesses = useBusinesses(true);
  const schedule = useSchedule();
  const { account, loggedIn, continueAsGuest, logOut, remove } = useAccount();
  // What the onboarding chose, while the account step after it is on screen.
  const [onboardingResult, setOnboardingResult] = useState<OnboardingResult | null>(null);
  // The "All set" summary that closes the first run.
  const [allSet, setAllSet] = useState<{ name: string | null; result: OnboardingResult } | null>(null);
  // The account whose preferences the map already took: from then on, the map's changes go to it.
  const preferencesFrom = useRef<string | null>(null);

  useEffect(() => {
    try {
      setHomeSeen(localStorage.getItem(HOME_SEEN_KEY) === "1");
    } catch {
      setHomeSeen(true);
    }
    // On a wide screen the sheet is a card with room to spare: start it open.
    if (window.matchMedia?.("(min-width: 1024px)").matches) setEtaOpen(true);
    const m = Number(new URLSearchParams(window.location.search).get("meet"));
    if (Number.isFinite(m) && m > 0) setSharedMeetingM(m);
  }, []);

  const courseLength = course?.lengthMetres ?? null;
  useEffect(() => {
    if (sharedMeetingM === null || courseLength === null) return;
    if (sharedMeetingM <= courseLength) setMeetingM(sharedMeetingM);
    setSharedMeetingM(null);
  }, [sharedMeetingM, courseLength]);

  const markHomeSeen = useCallback(() => {
    try {
      localStorage.setItem(HOME_SEEN_KEY, "1");
    } catch {}
    setHomeSeen(true);
  }, []);

  const currentPreferences: Preferences = useMemo(
    () => ({
      alertMinutes: account.state === "in" ? account.account.preferences.alertMinutes : null,
      layers: [...layers],
      crowd: showCrowd,
    }),
    [account, layers, showCrowd],
  );

  const applyPreferences = useCallback((preferences: Preferences) => {
    setLayers(new Set(LAYERS.filter((l) => preferences.layers.includes(l.id)).map((l) => l.id)));
    setShowCrowd(preferences.crowd);
  }, []);

  // An account found on opening, or logged into: the map starts from what it keeps.
  // Its alert is left wanted, to be armed when the user is located, as the onboarding does.
  const accountId = account.state === "in" ? account.account.id : null;
  useEffect(() => {
    if (account.state !== "in" || preferencesFrom.current === account.account.id) return;
    preferencesFrom.current = account.account.id;
    const { preferences } = account.account;
    applyPreferences(preferences);
    if (preferences.alertMinutes && typeof Notification !== "undefined" && Notification.permission === "granted") {
      saveWantedAlert(preferences.alertMinutes);
    }
    // Only when the account changes, not on every save of it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, applyPreferences]);

  // What is changed on the map goes to the account, a moment after the last change.
  useEffect(() => {
    if (account.state !== "in" || preferencesFrom.current !== account.account.id) return;
    if (samePreferences(currentPreferences, account.account.preferences)) return;
    const timer = setTimeout(() => {
      savePreferences(currentPreferences).then(loggedIn, () => undefined);
    }, SAVE_PREFERENCES_AFTER_MS);
    return () => clearTimeout(timer);
  }, [account, currentPreferences, loggedIn]);

  const finishOnboarding = (result: OnboardingResult) => {
    // What was chosen becomes the map's starting point.
    setLayers(new Set(LAYERS.filter((l) => result.layers.includes(l.id)).map((l) => l.id)));
    setShowCrowd(result.crowd);
    if (result.location === "manual") setMarking(true);
    // Already logged in (the onboarding was seen again): no account step.
    if (account.state === "in") return finishFirstRun(result, account.account);
    setOnboardingResult(result);
  };

  const finishFirstRun = (result: OnboardingResult, found: Account | null) => {
    if (found) {
      // What was just chosen wins over what an existing account kept: the map
      // does not take the account's preferences, it sends the new ones.
      const chosen = preferencesOf(result);
      preferencesFrom.current = found.id;
      loggedIn({ ...found, preferences: chosen });
      if (!samePreferences(chosen, found.preferences)) savePreferences(chosen).then(loggedIn, () => undefined);
    }
    markHomeSeen();
    setOnboardingResult(null);
    setAllSet({ name: found?.name ?? null, result });
  };

  const now = localClock + clockOffsetMs;
  const userMetres = location?.projection.metres ?? null;

  const eta = useMemo(() => {
    if (!state) return { kind: "no_data", reason: "no_report" } as const;
    return computeEta({
      state,
      userMetres,
      userOffsetM: location?.projection.offsetM ?? null,
      maxOffsetM: MAX_USER_OFFSET_M,
      now,
    });
  }, [state, userMetres, location, now]);

  const hasServices = businesses.some((c) => isService(c.category));

  const points = useMemo<MapPoint[]>(() => {
    const list: MapPoint[] = [];

    if (layers.has("stage") && schedule) {
      const day = state?.date ?? schedule.today;
      for (const e of schedule.events) {
        if (e.category !== "stage" || e.date !== day || e.lat === null || e.lng === null) continue;
        list.push({
          id: e.id,
          name: e.title,
          lat: e.lat,
          lng: e.lng,
          category: e.category,
          group: "stage",
          description: e.description,
          address: e.placeName,
          hours: e.endTime ? `${e.startTime} – ${e.endTime}` : e.startTime,
        });
      }
    }

    for (const c of businesses) {
      const service = isService(c.category);
      if (!layers.has(service ? "servicio" : "business")) continue;
      list.push({
        id: c.id,
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        category: c.category,
        group: service ? "servicio" : "business",
        description: c.description,
        address: c.address,
        hours: c.hours,
        offer: offerActive(c, state, course) ? c.offer : null,
        plan: c.plan,
        menu: c.menu,
        whatsapp: c.whatsapp,
        link: c.link,
      });
    }

    return list;
  }, [layers, businesses, schedule, state, course]);

  useEffect(() => {
    if (selectedPoint && !points.some((p) => p.id === selectedPoint.id)) setSelectedPoint(null);
  }, [points, selectedPoint]);

  const pointDistance =
    selectedPoint && location
      ? haversineDistance(location.lat, location.lng, selectedPoint.lat, selectedPoint.lng)
      : null;

  const toggleLayer = (id: LayerId) =>
    setLayers((earlier) => {
      const next = new Set(earlier);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const { density, share, decideShare } = useDensity(showCrowd, userMetres, courseLength);

  const suggestions = useMemo(() => {
    if (!showCrowd || !density?.enough || !state || !course) return [];
    const head = state.positions.head?.metres ?? 0;
    return density.bins
      .filter((b) => b.level === "calm" && b.fromM > head + 150)
      .map((b) => {
        const centre = b.fromM + BIN_M / 2;
        const e = computeEta({ state, userMetres: centre, userOffsetM: 0, maxOffsetM: MAX_USER_OFFSET_M, now });
        return {
          centre,
          place: nearestWaypoint(course, centre)?.name ?? "",
          arrives: e.kind === "arriving" ? { a: e.minMin, b: e.maxMin } : null,
          sorted: Math.abs(centre - (userMetres ?? head)),
        };
      })
      .sort((a, b) => a.sorted - b.sorted)
      .slice(0, 3);
  }, [showCrowd, density, state, userMetres, now, course]);

  const nearbyOffer = useMemo(() => {
    if (!location || selectedPoint) return null;
    let best: { c: Business; d: number } | null = null;
    for (const c of businesses) {
      if (c.plan !== "featured" || c.id === offerDismissed || !offerActive(c, state, course)) continue;
      const d = haversineDistance(location.lat, location.lng, c.lat, c.lng);
      if (d <= OFFER_RADIUS_M && (!best || d < best.d)) best = { c, d };
    }
    return best;
  }, [location, businesses, state, offerDismissed, selectedPoint, course]);

  const offerId = nearbyOffer?.c.id ?? null;
  useEffect(() => {
    if (offerId) countMetric(offerId, "offer");
  }, [offerId]);

  const reframe = (mode: "all" | "me" | "head") => setFraming({ mode, nonce: Date.now() });
  const goTo = (lat: number, lng: number) => setFraming({ mode: "point", lat, lng, nonce: Date.now() });

  if (homeSeen === null || account.state === "loading") return <div className="fixed inset-0 z-50 bg-brand" />;

  if (allSet) {
    return (
      <div className="fixed inset-0 z-50">
        <AllSet name={allSet.name} result={allSet.result} onGo={() => setAllSet(null)} />
      </div>
    );
  }

  if (!homeSeen) {
    // The onboarding stays mounted under the account step, so going back finds it as it was left.
    return (
      <div className="fixed inset-0 z-50">
        <div className={onboardingResult ? "hidden" : "h-full"}>
          <Onboarding
            paradeName={state?.name ?? "Onde"}
            onRequestLocation={request}
            onFinish={finishOnboarding}
            onSkip={() => finishOnboarding(SKIPPED_ONBOARDING)}
          />
        </div>
        {onboardingResult ? (
          <AccountScreen
            initialMode="signup"
            firstRun
            preferences={preferencesOf(onboardingResult)}
            onBack={() => setOnboardingResult(null)}
            onDone={(found) => finishFirstRun(onboardingResult, found)}
            onGuest={() => {
              continueAsGuest();
              finishFirstRun(onboardingResult, null);
            }}
          />
        ) : null}
      </div>
    );
  }

  if (account.state === "out") {
    return (
      <div className="fixed inset-0 z-50">
        <AccountScreen
          initialMode="login"
          firstRun={false}
          preferences={currentPreferences}
          onDone={loggedIn}
          onGuest={continueAsGuest}
        />
      </div>
    );
  }

  if (!course) return <CourseMissing failed={courseFailed} onRetry={retryCourse} />;

  const menuLayers: MenuLayer[] = LAYERS.filter((c) => c.id !== "servicio" || hasServices).map((c) => ({
    id: c.id,
    key: c.key,
    color: c.color,
    active: layers.has(c.id),
  }));
  // The dot is for "the parade is moving", not for "the parade is on the calendar".
  const live = state?.state === "in_progress" && Boolean(state.positions.head);
  const card = "pointer-events-auto mx-auto max-w-lg lg:mx-0 lg:max-w-[420px]";

  return (
    <div className="absolute inset-0 flex flex-col">
      <ParadeMap
        course={course}
        state={state}
        points={points}
        density={showCrowd ? density : null}
        pickedPoint={selectedPoint?.id ?? null}
        onPointClick={setSelectedPoint}
        location={location}
        now={now}
        pickingPoint={marking}
        onPointPicked={(lat, lng) => {
          setManual(lat, lng);
          setMarking(false);
        }}
        framing={framing}
        meetingM={meetingM}
      />

      <header className="pt-safe pointer-events-none relative z-20 px-3.5">
        <div className="mx-auto flex max-w-lg items-center gap-2 lg:mx-0 lg:max-w-md">
          <div className="pointer-events-auto flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[18px] bg-white px-3 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.28)]">
            <AppIcon size={26} className="shrink-0" />
            <div className="min-w-0 flex-1 leading-tight">
              <h1 className="display-font truncate text-[15px] text-ink">{state?.name ?? "Onde"}</h1>
              {!course.official && (
                <button
                  type="button"
                  aria-expanded={showProvisional}
                  onClick={() => setShowProvisional((v) => !v)}
                  className="mt-0.5 flex items-center gap-1 text-[10.5px] font-bold text-warn-text"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v6M12 7.5v.5" />
                  </svg>
                  {t("map.provisionalTag")}
                </button>
              )}
            </div>
            {live && <span role="img" aria-label={t("map.live")} title={t("map.live")} className="heartbeat size-2.5 shrink-0 rounded-full bg-ok" />}
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="pointer-events-auto flex h-[52px] shrink-0 items-center gap-1.5 rounded-[18px] bg-ink px-4 text-sm font-extrabold text-paper shadow-[0_8px_24px_-8px_rgba(0,0,0,0.28)] active:opacity-90"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
            {t("map.menu")}
          </button>
        </div>
      </header>

      {menuOpen && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 z-10 cursor-default"
          />
          <div className="absolute top-[calc(max(0.75rem,env(safe-area-inset-top))_+_60px)] right-3.5 z-20">
            <MapMenu
              layers={menuLayers}
              crowdActive={showCrowd}
              onToggleLayer={(id) => toggleLayer(id as LayerId)}
              onToggleCrowd={() => setShowCrowd((v) => !v)}
              onClose={() => setMenuOpen(false)}
              account={
                account.state === "in" ? { name: account.account.name } : account.state === "offline" ? { name: null } : null
              }
              onLogIn={() => {
                setMenuOpen(false);
                logOut();
              }}
              onLogOut={() => {
                setMenuOpen(false);
                preferencesFrom.current = null;
                logOut();
              }}
              onDeleteAccount={async () => {
                await remove();
                setMenuOpen(false);
                preferencesFrom.current = null;
              }}
            />
          </div>
        </>
      )}

      {showProvisional && !course.official && (
        <div className="pointer-events-none relative z-10 mt-1.5 px-3.5">
          <p className="pointer-events-auto mx-auto max-w-lg rounded-xl bg-white/95 px-3 py-2 text-[12px] font-semibold text-warn-text shadow-sm lg:mx-0 lg:max-w-md">
            {t("map.provisional")}
          </p>
        </div>
      )}

      {state && state.announcements.length > 0 && (
        <div className="pointer-events-none relative z-10 mt-2 px-3.5">
          <div className="pointer-events-auto mx-auto max-w-lg lg:mx-0 lg:max-w-md">
            <Announcements announcements={state.announcements} />
          </div>
        </div>
      )}

      {meetingM !== null && (
        <p className="pointer-events-auto relative z-10 mx-3 mt-1.5 self-start rounded-lg bg-ink px-2.5 py-1.5 text-[12px] font-semibold text-paper shadow-sm">
          {t("map.meetingPoint")}: {describePosition(course, meetingM, "you", t).phrase.replace(/^(estás|you're) /, "")}.{" "}
          <button type="button" onClick={() => setMeetingM(null)} className="underline underline-offset-2">
            {t("map.remove")}
          </button>
        </p>
      )}

      <div className="pointer-events-none relative z-10 mt-auto flex items-end justify-between gap-2 px-3.5 pb-2.5 lg:justify-end lg:gap-3 lg:pb-5">
        <div className="flex flex-col items-start gap-2.5">
          <button
            type="button"
            onClick={() => reframe("head")}
            className="pointer-events-auto flex h-11 items-center gap-2 rounded-[22px] bg-ink px-4 text-sm font-bold text-paper shadow-[0_6px_16px_-4px_rgba(0,0,0,0.4)] active:opacity-90"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--color-head)" aria-hidden>
              <path d="M6 3l12 9-12 9z" />
            </svg>
            {t("map.takeMe")}
          </button>

          <button
            type="button"
            onClick={() => (location ? reframe("me") : request())}
            aria-label={location ? t("map.center") : t("map.useLocation")}
            className="pointer-events-auto grid size-11 place-items-center rounded-full border-[1.5px] border-line-2 bg-white shadow-[0_6px_16px_-6px_rgba(0,0,0,0.3)] active:bg-paper-2"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--color-user)"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="12" cy="12" r="4" />
              <line x1="12" y1="2" x2="12" y2="5" />
              <line x1="12" y1="19" x2="12" y2="22" />
              <line x1="2" y1="12" x2="5" y2="12" />
              <line x1="19" y1="12" x2="22" y2="12" />
            </svg>
          </button>
        </div>

      </div>

      {showCrowd && share === "undecided" && (
        <div className="pointer-events-none relative z-10 px-3.5 pb-2">
          <div className={`${card} rounded-2xl border border-line-2 bg-white p-3.5 shadow-lg`}>
            <p className="text-sm font-bold text-ink">{t("crowd.question")}</p>
            <p className="mt-1 text-[13px] leading-snug text-ink-3">{t("crowd.explain")}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => decideShare("yes")}
                className="flex-1 rounded-full bg-ink px-3 py-2.5 text-[13px] font-bold text-paper"
              >
                {t("crowd.yes")}
              </button>
              <button
                type="button"
                onClick={() => decideShare("no")}
                className="flex-1 rounded-full border border-line-2 px-3 py-2.5 text-[13px] font-bold text-ink"
              >
                {t("crowd.no")}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCrowd && share !== "undecided" && (
        <div className="pointer-events-none relative z-10 px-3.5 pb-2">
          <div className={`${card} rounded-xl bg-white/95 px-3 py-2 shadow-md`}>
            {density?.enough ? (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-ink-3">
                  {(["calm", "busy", "full"] as const).map((n) => (
                    <span key={n} className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full" style={{ background: LEVEL_COLOR[n] }} aria-hidden />
                      {t(`crowd.${n}`)}
                    </span>
                  ))}
                  <span className="text-ink-4">· {t("crowd.people", { n: density.total })}</span>
                  <button
                    type="button"
                    aria-expanded={showSuggestions}
                    onClick={() => setShowSuggestions((v) => !v)}
                    className="ml-auto rounded-full bg-ink px-3 py-1 text-[12px] font-bold text-paper"
                  >
                    {t("crowd.where")}
                  </button>
                </div>
                {showSuggestions && (
                  <div className="mt-2 border-t border-line pt-2">
                    {suggestions.length === 0 ? (
                      <p className="text-[12px] font-semibold text-ink-3">{t("crowd.noSuggestions")}</p>
                    ) : (
                      <ul className="space-y-1">
                        {suggestions.map((s) => {
                          const p = pointAtMetre(course, s.centre);
                          return (
                            <li key={s.centre}>
                              <button
                                type="button"
                                onClick={() => goTo(p.lat, p.lng)}
                                className="w-full rounded-lg px-1 py-1 text-left text-[13px] text-ink active:bg-paper-2"
                              >
                                <b>{t("crowd.suggestion", { place: s.place })}</b>
                                {s.arrives && (
                                  <span className="text-ink-3"> · {t("crowd.arrivesIn", s.arrives)}</span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <p className="mt-1.5 text-[11px] leading-snug text-ink-4">{t("crowd.notice")}</p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-[12px] leading-snug font-semibold text-ink-3">
                {t("crowd.notEnough", {
                  min: MIN_USERS_GLOBAL,
                  current: density ? t("crowd.current", { n: density.total }) : "",
                })}
              </p>
            )}
          </div>
        </div>
      )}

      {nearbyOffer && !marking && (
        <div className="pointer-events-none relative z-10 px-3.5 pb-2">
          <div className={`${card} flex items-center gap-2.5 rounded-2xl border border-dashed border-[#d8b96a] bg-paper px-3.5 py-2.5 shadow-md`}>
            <button
              type="button"
              className="min-w-0 flex-1 text-left"
              onClick={() => {
                setLayers((c) => new Set(c).add("business"));
                const c = nearbyOffer.c;
                setSelectedPoint({
                  id: c.id, name: c.name, lat: c.lat, lng: c.lng, category: c.category, group: "business",
                  description: c.description, address: c.address, hours: c.hours, offer: c.offer,
                  plan: c.plan, menu: c.menu, whatsapp: c.whatsapp, link: c.link,
                });
                goTo(c.lat, c.lng);
              }}
            >
              <span className="text-[10px] font-extrabold tracking-[1.2px] text-[#8a7020]">
                {t("card.ad")} · {t("offer.nearby")}
              </span>
              <span className="block truncate text-[14px] font-extrabold text-ink">{nearbyOffer.c.offer}</span>
              <span className="block truncate text-[12px] text-ink-3">{nearbyOffer.c.name}</span>
            </button>
            <button
              type="button"
              aria-label={t("card.close")}
              onClick={() => setOfferDismissed(nearbyOffer.c.id)}
              className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 active:bg-paper-2"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {marking && (
        <div className="pointer-events-none relative z-10 px-3.5 pb-2">
          <p className={`${card} rounded-xl border border-user/40 bg-white px-3 py-2.5 text-center text-[13px] text-ink shadow-md`}>
            {t("map.tapWhere")}{" "}
            <button
              type="button"
              onClick={() => setMarking(false)}
              className="font-bold underline underline-offset-2"
            >
              {t("map.cancel")}
            </button>
          </p>
        </div>
      )}

      {!marking && errorMessage && permission !== "granted" && (
        <div className="pointer-events-none relative z-10 px-3.5 pb-2">
          <p className="mx-auto max-w-lg rounded-xl bg-white px-3 py-2 text-center text-[12px] text-ink-2 shadow-md lg:mx-0 lg:max-w-[420px]">
            {errorMessage}
          </p>
        </div>
      )}

      {!marking && location?.manual && (
        <div className="pointer-events-none relative z-10 px-3.5 pb-1.5">
          <p className={`${card} text-center text-[12px] font-semibold text-ink-3`}>
            {describePosition(course, location.projection.metres, "you", t).phrase || t("map.manualSpot")}
            .{" "}
            <button type="button" onClick={clearManual} className="underline underline-offset-2">
              {t("map.useGps")}
            </button>
          </p>
        </div>
      )}

      <div className="relative z-10 lg:mb-5 lg:ml-3.5 lg:w-[420px]">
        {selectedPoint ? (
          <PointCard
            course={course}
            point={selectedPoint}
            distanceM={pointDistance}
            onClose={() => setSelectedPoint(null)}
            onTakeMe={() => goTo(selectedPoint.lat, selectedPoint.lng)}
          />
        ) : (
          <EtaBar
            course={course}
            eta={eta}
            state={state}
            connection={connection}
            now={now}
            userMetres={
              location && location.projection.offsetM <= MAX_USER_OFFSET_M ? userMetres : null
            }
            onRequestLocation={request}
            onPickPoint={() => setMarking(true)}
            open={etaOpen}
            onToggle={() => setEtaOpen((v) => !v)}
          />
        )}
      </div>
    </div>
  );
}

function CourseMissing({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="absolute inset-0 grid place-items-center bg-paper-2 px-8 text-center">
      {failed ? (
        <div role="alert" className="flex max-w-xs flex-col items-center gap-3">
          <p className="text-[15px] font-semibold text-ink-2">{t("course.failed")}</p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-extrabold text-paper active:opacity-90"
          >
            {t("course.retry")}
          </button>
        </div>
      ) : (
        <p role="status" className="text-[14px] font-semibold text-ink-3">
          {t("course.loading")}
        </p>
      )}
    </div>
  );
}
