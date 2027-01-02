import { Pressable, Text, View } from "react-native";
import { digitsOnly, numericOnly, rollMinutes } from "@moonshot/core/helpers";
import { RIDE_ZONES } from "@moonshot/core/planDraft";
import { rideActualWords, ridePlanStats } from "@moonshot/core/editor/ride";
import { useTheme } from "../ui/theme";
import { Body, Micro } from "../ui/Type";
import { Field } from "./FinishSheet";

// Edit for a ride or run/walk (workout editor spec, rules 42–44), as the web's RidePlanFields and RideActualCard: the
// plan while it's open, the plan as figures once it's done or past, and what was actually ridden.

export interface Figures {
  dist: string;
  elev: string;
  hrs: string;
  mins: string;
}

const card = (t: ReturnType<typeof useTheme>) => ({
  backgroundColor: t.colors.surface,
  borderRadius: t.radius.lg,
  boxShadow: t.elevation.hairline,
  padding: t.space[4],
  marginTop: t.space[4],
});

/** Distance, Elevation and Duration (hours and minutes, with 90 minutes rolled into 1 h 30 min). */
function FigureFields({
  v,
  onChange,
  placeholders,
  hints,
  durationName,
}: {
  v: Figures;
  onChange: (v: Figures) => void;
  placeholders: [string, string, string, string];
  hints?: [string, string, string];
  durationName: string;
}) {
  const t = useTheme();
  return (
    <>
      <View
        style={{ flexDirection: "row", gap: t.space[3], marginTop: t.space[4] }}
      >
        <Field
          label="Distance"
          note="(miles)"
          decimal
          value={v.dist}
          placeholder={placeholders[0]}
          hint={hints?.[0]}
          onChange={(dist) => onChange({ ...v, dist: numericOnly(dist) })}
        />
        <Field
          label="Elevation"
          note="(feet)"
          value={v.elev}
          placeholder={placeholders[1]}
          hint={hints?.[1]}
          onChange={(elev) => onChange({ ...v, elev: digitsOnly(elev) })}
        />
      </View>
      <Body tone="slate" bold style={{ marginTop: t.space[4] }}>
        Duration
      </Body>
      <View
        accessibilityLabel={durationName}
        style={{ flexDirection: "row", gap: t.space[3] }}
      >
        <Field
          label="Hours"
          value={v.hrs}
          placeholder={placeholders[2]}
          onChange={(hrs) =>
            onChange({ ...v, hrs: digitsOnly(hrs).slice(0, 2) })
          }
        />
        <Field
          label="Minutes"
          value={v.mins}
          placeholder={placeholders[3]}
          onChange={(mins) =>
            onChange({ ...v, mins: digitsOnly(mins).slice(0, 2) })
          }
          onBlur={() => {
            const r = rollMinutes(v.hrs, v.mins);
            if (r) onChange({ ...v, ...r });
          }}
        />
      </View>
      {hints ? (
        <Text
          style={{
            color: t.colors.muted,
            fontSize: t.text.sm,
            marginTop: t.space[1],
          }}
        >
          {hints[2]}
        </Text>
      ) : null}
    </>
  );
}

/** "Ride plan" (or "Run plan") while it can change: its figures and Target effort. */
export function RidePlanCard({
  word,
  v,
  zone,
  onChange,
  onZone,
}: {
  word: "ride" | "run";
  v: Figures;
  zone: string;
  onChange: (v: Figures) => void;
  onZone: (zone: string) => void;
}) {
  const t = useTheme();
  return (
    <View style={card(t)}>
      <Micro>{word === "run" ? "Run plan" : "Ride plan"}</Micro>
      <FigureFields
        v={v}
        onChange={onChange}
        placeholders={["24.5", "1200", "1", "20"]}
        durationName="Duration"
      />
      <Body tone="slate" bold style={{ marginTop: t.space[5] }}>
        Target effort
      </Body>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Target effort"
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: t.space[2],
          marginTop: t.space[2],
        }}
      >
        {RIDE_ZONES.map((z) => {
          const on = zone === z;
          return (
            <Pressable
              key={z}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onZone(z)}
              style={{
                minHeight: 44,
                justifyContent: "center",
                paddingHorizontal: t.space[3],
                borderRadius: t.radius.full,
                borderWidth: 1.5,
                borderColor: on ? t.colors.accent : t.colors.line,
                backgroundColor: t.colors.surface,
              }}
            >
              <Body bold={on}>{z}</Body>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The plan once it can't change: its figures, with why beside the heading. */
export function RidePlanFixed({
  word,
  lockNote,
  plan,
}: {
  word: "ride" | "run";
  lockNote: string;
  plan: { dist: string; elev: string; minutes: number; zone: string };
}) {
  const t = useTheme();
  return (
    <View style={{ marginTop: t.space[5] }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: t.space[2],
        }}
      >
        <Micro>{word === "run" ? "Run plan" : "Ride plan"}</Micro>
        <Text
          style={{
            color: t.colors.muted,
            fontSize: t.text.sm,
            fontWeight: t.weight.medium,
            marginLeft: "auto",
          }}
        >
          {lockNote}
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: t.space[5],
          marginTop: t.space[3],
        }}
      >
        {ridePlanStats(plan).map((s) => (
          <View
            key={s.label}
            accessible
            accessibilityLabel={s.label + ": " + s.value}
          >
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>
              {s.label}
            </Text>
            <Text
              style={{
                color: t.colors.ink,
                fontSize: t.text.lg,
                fontWeight: t.weight.bold,
                fontVariant: ["tabular-nums"],
              }}
            >
              {s.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** "What you actually rode" (or covered): against the plan, with a bar, the figures to fill in and where it stands. */
export function RideActualCard({
  word,
  done,
  plan,
  v,
  onChange,
}: {
  word: "ride" | "run";
  done: boolean;
  plan: { dist: string; elev: string; minutes: number };
  v: Figures;
  onChange: (v: Figures) => void;
}) {
  const t = useTheme();
  const w = rideActualWords({ word, done, plan, actualDist: v.dist });
  return (
    <View style={card(t)}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: t.space[2],
        }}
      >
        <Micro>{w.heading}</Micro>
        <Text
          style={{
            color: t.colors.ink,
            fontSize: t.text.lg,
            fontWeight: t.weight.bold,
            fontVariant: ["tabular-nums"],
            marginLeft: "auto",
          }}
        >
          {w.pctLabel}
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={w.heading}
        accessibilityValue={{ min: 0, max: 100, now: w.barPct }}
        style={{
          height: 8,
          borderRadius: t.radius.full,
          backgroundColor: t.colors.mist,
          overflow: "hidden",
          marginTop: t.space[3],
        }}
      >
        <View
          style={{
            width: `${w.barPct}%`,
            height: "100%",
            backgroundColor: t.colors.accent,
            borderRadius: t.radius.full,
          }}
        />
      </View>
      <View style={{ marginTop: t.space[1] }}>
        <FigureFields
          v={v}
          onChange={onChange}
          placeholders={[w.distPlaceholder, w.elevPlaceholder, "0", "0"]}
          hints={[w.distHint, w.elevHint, w.durHint]}
          durationName="Actual duration"
        />
      </View>
      {/* Plan met: said in the accent. */}
      <Text
        style={{
          marginTop: t.space[4],
          fontSize: t.text.base,
          fontWeight: w.met ? t.weight.semibold : t.weight.regular,
          color: w.met ? t.colors.accentDeep : t.colors.muted,
        }}
      >
        {w.note}
      </Text>
    </View>
  );
}
