import { parseProgress, type Schedule } from "@onde/core/api/schedule";
import { dateParts, minutesOfTime } from "@onde/core/dates";
import { shortTime, timeOfDay } from "@onde/core/format";
import type { WaypointPass } from "@onde/core/progress";
import type { Parade } from "@onde/core/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { getApi } from "@/api/client";
import { Failed, Loading } from "@/components/load-states";
import { useSchedule } from "@/hooks/use-schedule";
import { useLanguage } from "@/i18n";
import { colors, fonts, spacing, type } from "@/theme";

interface Row {
  id: string;
  time: string;
  title: string;
  place: string;
  parade: Parade | null;
}

function daysOf(schedule: Schedule): string[] {
  return [...new Set([...schedule.parades.map((p) => p.date), ...schedule.events.map((e) => e.date)])].filter(Boolean).sort();
}

function rowsOf(schedule: Schedule, day: string): Row[] {
  return [
    ...schedule.parades.filter((p) => p.date === day).map((p) => ({ id: p.id, time: p.startTime, title: p.name, place: "", parade: p })),
    ...schedule.events
      .filter((e) => e.date === day)
      .map((e) => ({ id: e.id, time: e.startTime, title: e.title, place: e.placeName, parade: null })),
  ].sort((a, b) => minutesOfTime(a.time) - minutesOfTime(b.time));
}

/** Where a parade under way or finished has already passed, read when it is opened. */
function Progress({ paradeId }: { paradeId: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [passes, setPasses] = useState<WaypointPass[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    getApi(`/api/parades/${encodeURIComponent(paradeId)}/progress`, parseProgress).then(
      (found) => alive && setPasses(found),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [open, paradeId]);

  return (
    <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line, gap: 4 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)} hitSlop={8}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: colors.ink, textDecorationLine: "underline" }}>
          {open ? t("parades.hide") : t("parades.progress")}
        </Text>
      </Pressable>
      {open &&
        passes?.map((p) => (
          <View key={p.waypointId} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.md }}>
            <Text style={{ ...type.caption, color: p.ts ? colors.ink : colors.ink3 }}>{p.name}</Text>
            <Text style={{ ...type.caption, fontFamily: fonts.bold, color: p.ts ? colors.ink2 : colors.ink3 }}>
              {p.ts ? shortTime(p.ts) : t("parades.notYet")}
            </Text>
          </View>
        ))}
    </View>
  );
}

/** The whole schedule, one day at a time. */
export function ParadesScreen() {
  const { t } = useLanguage();
  const { load, refresh } = useSchedule();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const schedule = load.state === "ready" ? load.schedule : null;
  const days = useMemo(() => (schedule ? daysOf(schedule) : []), [schedule]);
  const day =
    selectedDay ??
    (schedule ? (days.includes(schedule.today) ? schedule.today : (days.find((d) => d > schedule.today) ?? days[0] ?? null)) : null);
  const rows = useMemo(() => (schedule && day ? rowsOf(schedule, day) : []), [schedule, day]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.paper3 }}
      contentContainerStyle={{ paddingVertical: spacing.lg, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
    >
      <View style={{ paddingHorizontal: spacing.md, gap: 4 }}>
        <Text accessibilityRole="header" style={type.display}>
          {t("parades.title")}
        </Text>
        <Text style={type.caption}>{t("parades.sub")}</Text>
      </View>

      {load.state === "loading" && <Loading />}
      {load.state === "failed" && (
        <View style={{ paddingHorizontal: spacing.md }}>
          <Failed onRetry={() => void refresh()} />
        </View>
      )}

      {schedule && (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}
          >
            {days.map((d) => {
              const active = d === day;
              const p = dateParts(d);
              return (
                <Pressable
                  key={d}
                  accessibilityRole="tab"
                  accessibilityLabel={p.long}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedDay(d)}
                  style={{
                    width: 56,
                    alignItems: "center",
                    paddingVertical: 10,
                    borderRadius: 16,
                    borderCurve: "continuous",
                    borderWidth: 1,
                    borderColor: active ? colors.ink : colors.line2,
                    backgroundColor: active ? colors.ink : colors.white,
                  }}
                >
                  <Text style={{ fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: active ? colors.paper2 : colors.ink3 }}>{p.shortDay}</Text>
                  <Text style={{ fontFamily: fonts.black, fontSize: 20, color: active ? colors.paper : colors.ink }}>{p.dayNumber}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={{ paddingHorizontal: spacing.md, gap: 12 }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, color: colors.warnText, backgroundColor: colors.paper, padding: 8, borderRadius: 10, overflow: "hidden" }}>
              {t("parades.sample")}
            </Text>

            {rows.length === 0 && <Text style={type.caption}>{t("parades.empty")}</Text>}
            {rows.map((row) => (
              <View
                key={row.id}
                style={{ borderRadius: 16, borderCurve: "continuous", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, padding: spacing.md }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <View style={{ width: 84, alignItems: "center" }}>
                    <Text style={{ fontFamily: fonts.extraBold, fontSize: 15, color: colors.ink }}>{timeOfDay(row.time)}</Text>
                    {day === schedule.today && (
                      <Text style={{ fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: colors.headText, textTransform: "uppercase" }}>
                        {t("parades.today")}
                      </Text>
                    )}
                  </View>
                  <View style={{ width: 1, height: 38, backgroundColor: colors.line }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink }}>{row.title}</Text>
                    <Text style={type.caption}>
                      {row.parade && row.parade.state !== "scheduled" && (
                        <Text style={{ fontFamily: fonts.bold, color: row.parade.state === "in_progress" ? colors.ok : colors.ink3 }}>
                          {t(row.parade.state === "in_progress" ? "parades.inProgress" : "parades.finished")}
                          {" · "}
                        </Text>
                      )}
                      {row.parade ? t("parades.followable") : row.place}
                    </Text>
                  </View>
                </View>
                {row.parade && row.parade.state !== "scheduled" && <Progress paradeId={row.parade.id} />}
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}
