import type { Schedule } from "@onde/core/api/schedule";
import { dateParts, minuteOfDayInPasto, minutesOfTime } from "@onde/core/dates";
import { timeOfDay } from "@onde/core/format";
import type { Parade, ScheduleEvent } from "@onde/core/types";
import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { Announcements } from "@/components/announcements";
import { Button } from "@/components/button";
import { Failed, Loading } from "@/components/load-states";
import { useClock } from "@/hooks/use-clock";
import { useCurrentParade } from "@/hooks/use-current-parade";
import { useSchedule } from "@/hooks/use-schedule";
import { useLanguage, type Translator } from "@/i18n";
import { colors, fonts, spacing, type } from "@/theme";

interface DayEvent extends ScheduleEvent {
  inFlight: boolean;
  hasPassed: boolean;
}

/** The day to show: today if something happens today, otherwise the next day that has something. */
function dayOf(schedule: Schedule): string | null {
  const dates = [...new Set([...schedule.events.map((e) => e.date), ...schedule.parades.map((p) => p.date)])].sort();
  return dates.includes(schedule.today) ? schedule.today : (dates.find((d) => d > schedule.today) ?? null);
}

function eventsOf(schedule: Schedule, day: string | null, minutesNow: number): DayEvent[] {
  const today = day === schedule.today;
  return schedule.events
    .filter((e) => e.date === day)
    .sort((a, b) => minutesOfTime(a.startTime) - minutesOfTime(b.startTime))
    .map((e) => {
      const start = minutesOfTime(e.startTime);
      const end = e.endTime ? minutesOfTime(e.endTime) : start + 60;
      return { ...e, inFlight: today && minutesNow >= start && minutesNow < end, hasPassed: today && minutesNow >= end };
    });
}

function card(extra: object = {}) {
  return {
    borderRadius: 20,
    borderCurve: "continuous" as const,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
    padding: spacing.md,
    ...extra,
  };
}

function CurrentParade({ parade, schedule, t }: { parade: Parade | null; schedule: Schedule; t: Translator }) {
  const live = parade?.state === "in_progress";
  const status = !parade
    ? t("today.notStarted")
    : parade.state === "finished"
      ? t("parades.finished")
      : parade.date !== schedule.today
        ? t("today.starts", { date: dateParts(parade.date).long, time: timeOfDay(parade.startTime) })
        : t("today.notStarted");

  if (live && parade) {
    return (
      <View style={card({ borderWidth: 2, borderColor: colors.head, padding: 0, overflow: "hidden", boxShadow: "0 10px 26px -12px rgba(253, 22, 186, 0.4)" })}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.head, paddingHorizontal: spacing.md, paddingVertical: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white }} />
          <Text style={{ fontFamily: fonts.extraBold, fontSize: 13, letterSpacing: 1.5, color: colors.white }}>{t("today.rightNow")}</Text>
        </View>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Text accessibilityRole="header" style={type.title}>
            {parade.name}
          </Text>
          <Button title={t("today.followOnMap")} onPress={() => router.navigate("/")} />
        </View>
      </View>
    );
  }

  return (
    <View style={card({ gap: spacing.sm })}>
      <Text accessibilityRole="header" style={type.title}>
        {parade?.name ?? t("parades.empty")}
      </Text>
      <Text style={type.caption}>{status}</Text>
      <Button title={t("today.openMap")} onPress={() => router.navigate("/")} style={{ marginTop: spacing.sm }} />
    </View>
  );
}

function EventRow({ event, isToday, t }: { event: DayEvent; isToday: boolean; t: Translator }) {
  if (event.sponsored) {
    return (
      <View style={card({ borderStyle: "dashed", borderColor: "#d8b96a", backgroundColor: colors.paper, gap: 6 })}>
        <Text style={{ alignSelf: "flex-start", fontFamily: fonts.extraBold, fontSize: 10, letterSpacing: 1.4, color: "#8a7020", backgroundColor: "#f0e2b8", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5, overflow: "hidden" }}>
          {t("card.ad")}
        </Text>
        <Text style={type.headline}>{event.title}</Text>
        <Text style={type.caption}>
          {timeOfDay(event.startTime)} · {event.placeName}
        </Text>
      </View>
    );
  }
  const label = event.inFlight ? t("today.now") : event.hasPassed ? t("today.over") : t("today.comingUp");
  const labelColor = event.inFlight ? colors.headText : event.hasPassed ? colors.ink3 : colors.tail;
  return (
    <View style={card({ flexDirection: "row", alignItems: "center", gap: 14, borderColor: colors.line, opacity: event.hasPassed ? 0.6 : 1 })}>
      <View style={{ width: 64, alignItems: "center" }}>
        <Text style={{ fontFamily: fonts.extraBold, fontSize: 17, color: colors.ink, fontVariant: ["tabular-nums"] }}>{event.startTime}</Text>
        {isToday && <Text style={{ fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: labelColor, textTransform: "uppercase" }}>{label}</Text>}
      </View>
      <View style={{ width: 1, height: 38, backgroundColor: colors.line }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink }}>{event.title}</Text>
        <Text style={type.caption}>{event.placeName}</Text>
        {event.hasPassed && event.endTime && <Text style={type.caption}>{t("today.ended", { time: timeOfDay(event.endTime) })}</Text>}
      </View>
    </View>
  );
}

/** Today: the current parade first (highlighted when it is under way), the team's messages, and today's events. */
export function TodayScreen() {
  const { t } = useLanguage();
  const { load, refresh: refreshSchedule } = useSchedule();
  const { parade: state, refresh: refreshParade } = useCurrentParade();
  const now = useClock(30_000);
  const minutesNow = minuteOfDayInPasto(now);
  const [refreshing, setRefreshing] = useState(false);

  const schedule = load.state === "ready" ? load.schedule : null;
  const day = schedule ? dayOf(schedule) : null;
  const events = useMemo(() => (schedule ? eventsOf(schedule, day, minutesNow) : []), [schedule, day, minutesNow]);
  const current = schedule?.parades.find((p) => p.id === schedule.currentId) ?? null;
  const otherParades = schedule ? schedule.parades.filter((p) => p.date === day && p.id !== schedule.currentId) : [];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshSchedule(), refreshParade()]);
    setRefreshing(false);
  }, [refreshSchedule, refreshParade]);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.paper3 }}
      contentContainerStyle={{ padding: spacing.md, paddingTop: spacing.lg, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
    >
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={type.display}>
          {t("today.title")}
        </Text>
        {schedule && (
          <Text style={type.caption}>
            {current ? `${current.name} · ` : ""}
            {dateParts(schedule.today).long}
          </Text>
        )}
      </View>

      {state && <Announcements announcements={state.announcements} />}

      {load.state === "loading" && <Loading />}
      {load.state === "failed" && <Failed onRetry={() => void refreshSchedule()} />}

      {schedule && (
        <>
          <CurrentParade parade={current} schedule={schedule} t={t} />

          <Text style={{ fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, color: colors.warnText, backgroundColor: colors.paper, padding: 8, borderRadius: 10, overflow: "hidden" }}>
            {t("today.sample")}
          </Text>

          {day && day !== schedule.today && <Text style={{ ...type.headline, fontSize: 14 }}>{t("today.next", { date: dateParts(day).long })}</Text>}
          {otherParades.map((p) => (
            <View key={p.id} style={card({ flexDirection: "row", alignItems: "center", gap: 14, borderColor: colors.line })}>
              <Text style={{ width: 64, textAlign: "center", fontFamily: fonts.extraBold, fontSize: 17, color: colors.ink, fontVariant: ["tabular-nums"] }}>
                {p.startTime}
              </Text>
              <View style={{ width: 1, height: 38, backgroundColor: colors.line }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink }}>{p.name}</Text>
                <Text style={type.caption}>{t("parades.followable")}</Text>
              </View>
            </View>
          ))}
          {events.length === 0 && otherParades.length === 0 && <Text style={type.caption}>{t("today.nothing")}</Text>}
          {events.map((event) => (
            <EventRow key={event.id} event={event} isToday={day === schedule.today} t={t} />
          ))}
        </>
      )}
    </ScrollView>
  );
}
