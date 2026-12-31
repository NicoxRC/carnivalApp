import { describePosition, projectOnCourse } from "@onde/core/course";
import { shortDistance, timeAgo } from "@onde/core/format";
import { ACCEPTABLE_ACCURACY_M, SEND_INTERVAL_MS } from "@onde/core/reporting";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";

import { useClock } from "@/hooks/use-clock";
import { useCourse } from "@/hooks/use-course";
import { imHere, markWaypoint, stopReporting, type Reporting } from "@/hooks/use-reporting";
import { colors, fonts, spacing, type } from "@/theme";

import { Choice, dark, Notice, OutlineButton } from "./ui";

/** Further than this from the course, the person is told so. */
const FAR_M = 150;

function Datum({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ ...type.caption, color: dark.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.paper, fontVariant: ["tabular-nums"] }}>{value}</Text>
    </View>
  );
}

function statusText(r: Reporting, late: boolean): string {
  if (r.network === "no_signal") return "Sin señal: se guarda y se manda cuando vuelva";
  if (r.onHold) return "De respaldo: otro reportero lleva este puesto";
  if (r.lastSentAt === null) return "Buscando tu ubicación";
  return late ? "Hace rato no sale nada" : "Mandando tu ubicación";
}

/** What the person sees while they report. */
export function ActiveReporting({ r }: { r: Reporting }) {
  const now = useClock(1000);
  const { course } = useCourse();
  const [message, setMessage] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [waypoint, setWaypoint] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const projection = r.fix && course ? projectOnCourse(course, r.fix.lat, r.fix.lng) : null;
  const where =
    projection && course
      ? projection.offsetM > FAR_M
        ? `Estás a ${shortDistance(projection.offsetM)} de la senda`
        : describePosition(course, projection.metres, "you").phrase
      : null;
  const late = r.lastSentAt !== null && now - r.lastSentAt > SEND_INTERVAL_MS * 3;
  const imprecise = r.fix !== null && r.fix.accuracyM > ACCEPTABLE_ACCURACY_M;
  const sending = r.network === "ok" && !late && r.lastSentAt !== null;

  const tapImHere = () => {
    const ok = imHere();
    void Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    setMessage(ok ? "Listo, ya saben por dónde vas." : "Todavía no hay buen GPS. Marcá un punto de referencia.");
  };

  const finish = () =>
    Alert.alert("¿Terminar?", "Tu ubicación deja de mandarse.", [
      { text: "Seguir reportando", style: "cancel" },
      { text: "Terminar", style: "destructive", onPress: () => void stopReporting() },
    ]);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.sm, padding: spacing.lg, borderRadius: 24, borderCurve: "continuous", backgroundColor: dark.card }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: sending ? "#3ddc97" : colors.middle }} />
          <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.paper }}>
            {statusText(r, late)}
          </Text>
        </View>
        <Text style={{ ...type.display, color: colors.paper }}>{r.lastSentAt ? timeAgo(r.lastSentAt, now) : "—"}</Text>
        <Text style={{ ...type.caption, color: dark.muted }}>último envío</Text>
        <View style={{ flexDirection: "row", gap: spacing.md, marginTop: spacing.sm }}>
          <Datum
            label="GPS"
            value={
              r.gps === "ok" && r.fix && Number.isFinite(r.fix.accuracyM)
                ? `± ${Math.round(r.fix.accuracyM)} m`
                : r.gps === "searching"
                  ? "buscando…"
                  : "sin GPS"
            }
          />
          <Datum label="Por mandar" value={r.pending === 0 ? "nada" : `${r.pending} puntos`} />
        </View>
        {where && <Text style={{ ...type.headline, color: colors.paper }}>{where}</Text>}
      </View>

      {r.gps === "denied" && (
        <>
          <Notice tone="alert">No diste permiso de ubicación. Activalo en los ajustes del celular, o marcá por punto de referencia.</Notice>
          <OutlineButton title="Abrir los ajustes" onPress={() => void Linking.openSettings()} />
        </>
      )}
      {r.gps === "error" && (
        <Notice tone="alert">No se pudo leer el GPS. Revisá que la ubicación del celular esté prendida.</Notice>
      )}
      {r.onHold && (
        <Notice>
          Otra persona con tu mismo puesto está mandando su ubicación, así que la tuya no se usa por ahora. Dejá esto andando: si la
          otra se queda sin señal un minuto, entrás vos solo.
        </Notice>
      )}
      {imprecise && (
        <Notice>
          El GPS está muy impreciso y así no se manda. Salí a cielo abierto, revisá que la «Ubicación precisa» de Onde esté activa en
          los ajustes, o marcá por punto de referencia.
        </Notice>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={tapImHere}
        style={({ pressed }) => ({
          minHeight: 92,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 28,
          borderCurve: "continuous",
          backgroundColor: colors.middle,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ fontFamily: fonts.black, fontSize: 26, color: colors.ink }}>Estoy aquí</Text>
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={{ ...type.caption, color: dark.muted, textAlign: "center" }}>
        {message ?? "Tocalo cuando el desfile se pare o vuelva a arrancar."}
      </Text>

      <Text style={{ ...type.body, fontSize: 14, color: dark.muted }}>
        Podés bloquear la pantalla y guardar el celular: la ubicación sigue saliendo. No cierres la app del todo.
      </Text>

      <OutlineButton title="¿El GPS no funciona? Marcá por dónde vas" onPress={() => setMarking((v) => !v)} />
      {marking && (
        <View style={{ gap: spacing.sm }}>
          <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
            {(course?.waypoints ?? []).map((w) => (
              <Choice key={w.id} label={w.name} checked={waypoint === w.id} onPress={() => setWaypoint(w.id)} />
            ))}
          </View>
          <OutlineButton
            title="Marcar este punto"
            onPress={() => {
              if (!waypoint) {
                setMessage("Elegí primero el punto más cercano.");
                return;
              }
              markWaypoint(waypoint);
              setWaypoint(null);
              setMarking(false);
              setMessage("Listo, marcado por el punto de referencia.");
            }}
          />
        </View>
      )}

      <OutlineButton title="Terminar el recorrido" onPress={finish} />
    </View>
  );
}
