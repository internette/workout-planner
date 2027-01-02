import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DOWFULL, MON3 } from "@moonshot/core/constants";
import {
  formatElapsed,
  idOf,
  isoOf,
  monDay,
  toMinutes,
} from "@moonshot/core/helpers";
import { typeLabelOf } from "@moonshot/core/calendar/day";
import { reopenSave } from "@moonshot/core/plan/sessionSaves";
import {
  clockSeconds,
  liveView,
  toggleClock,
  type LiveState,
} from "@moonshot/core/session/live";
import {
  rideDoneLabel,
  rideFinishNote,
  rideFinishStart,
  rideRecap,
  rideStats,
  unmarkQuestion,
  type RideFinish,
} from "@moonshot/core/session/ride";
import { WEB_URL } from "../../src/api";
import { usePlanContext } from "../../src/data/PlanContext";
import { sendSave } from "../../src/data/sessions";
import { settingsNow, setSetting } from "../../src/data/settings";
import { inTime } from "../../src/data/sync";
import { Button } from "../../src/ui/Button";
import { Sheet } from "../../src/ui/Sheet";
import { SyncPill } from "../../src/ui/SyncPill";
import { useTheme } from "../../src/ui/theme";
import { Body, Micro } from "../../src/ui/Type";
import { takeAfterEdit } from "../../src/workout/afterEdit";
import { doItToday } from "../../src/workout/doToday";
import { FinishSheet, type FinishDraft } from "../../src/workout/FinishSheet";
import { LeaveSheet } from "../../src/workout/LeaveSheet";
import { WorkoutCard } from "../../src/workout/WorkoutCard";

// A ride's or run's workout page, as the web's (live-workout spec, rule 41; phone-app spec, rule 19): the date line,
// the workout timer (Start, Pause, Finish and Start over), its figures (Distance, Duration, Elevation, Effort: as
// planned, then as ridden with the plan beside what differs) with Mark ride complete or Ride completed, and Write about
// it once it's done. Marking it complete is finishing it: the Finish sheet, filled in from the clock or the plan, with
// the distance and climb. A day gone by offers I did it; a day ahead, Do it today. Edit for its plan and Moonwalk's
// finds are still on the web.

const SIGNAL =
  "Your signal dropped before this could save. Try again in a moment.";

export default function Ride() {
  const t = useTheme();
  const router = useRouter();
  const { id, moved } = useLocalSearchParams<{ id: string; moved?: string }>();
  const { model, session, liveOf, setLive, queue, db, patchModel, reload } =
    usePlanContext();
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  const [fin, setFin] = useState<(FinishDraft & { start: RideFinish }) | null>(
    null,
  );
  const [finBusy, setFinBusy] = useState(false);
  const [unmark, setUnmark] = useState(false);
  const [leaveAsk, setLeaveAsk] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const text = id ? takeAfterEdit(id) : null;
      if (!text) return;
      setNotice(text);
      AccessibilityInfo.announceForAccessibility(text);
    }, [id]),
  );
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, []);

  const at = model ? model.entries.find((e) => idOf(e.av) === id) : null;
  const av = at ? at.av : null;
  const s = id ? liveOf(id) : null;
  const finished =
    !!av && !!av.actual && toMinutes(av.actual.hrs, av.actual.mins) > 0;
  const done = !!av && (av.s === "c" || finished);
  const todayIso = isoOf(new Date(now));
  const v =
    s && id && av
      ? liveView({
          id,
          list: [],
          s,
          finished: done,
          now,
          before: {},
          lastTime: () => "",
        })
      : null;

  useEffect(() => {
    if (moved && av) setNotice("“" + av.name + "” moved to today.");
  }, [moved, !!av]); // eslint-disable-line react-hooks/exhaustive-deps

  const running = !!s?.clock?.runningSince && !done;
  const pauseHere = () => {
    if (s && s.clock && s.clock.runningSince && id)
      setLive(id, toggleClock(s, Date.now()).s);
  };
  const leave = () => {
    if (!running) return router.back();
    const choice = settingsNow().leave;
    if (choice === "ask") return setLeaveAsk(true);
    if (choice === "pause") pauseHere();
    router.back();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!running) return false;
      leave();
      return true;
    });
    return () => sub.remove();
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session.loading && !session.signedIn)
    return <Redirect href="/sign-in" />;
  if (!model || !av || !av.ride || !s || !v || !id) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: t.colors.canvas,
          padding: t.space[5],
        }}
      >
        <Back onPress={() => router.back()} />
        <Body tone="muted" style={{ marginTop: t.space[5] }}>
          {model ? "This workout isn’t on your calendar any more." : "Loading…"}
        </Body>
      </SafeAreaView>
    );
  }

  const say = (text: string) =>
    text && AccessibilityInfo.announceForAccessibility(text);
  const [y, m, d] = at!.iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const dayLabel = DOWFULL[date.getDay()] + ", " + MON3[m - 1] + " " + d;
  const isPast = at!.iso < todayIso;
  const isFuture = at!.iso > todayIso;
  const showCard = !isFuture && (!!s.clock || (!done && !isPast));
  const isMissed = isPast && !done && !s.clock;
  const secs = clockSeconds(s.clock, now);

  // Finish (or Mark complete, or I did it): the clock stops and the sheet opens, filled in from the clock or the plan.
  const openFinish = () => {
    const start = rideFinishStart(
      av,
      s.clock ? clockSeconds(s.clock, Date.now()) : null,
    );
    const wasRunning = !!s.clock && !!s.clock.runningSince;
    if (wasRunning) setLive(id, toggleClock(s, Date.now()).s);
    setFin({
      hrs: start.hrs,
      mins: start.mins,
      editTime: true,
      wasRunning,
      ride: { dist: start.dist, elev: start.elev },
      start,
    });
  };
  const keepGoing = () => {
    const was = fin && fin.wasRunning;
    setFin(null);
    if (was && s.clock && !s.clock.runningSince)
      setLive(id, toggleClock(s, Date.now()).s);
  };
  const finMinutes = fin ? toMinutes(fin.hrs, fin.mins) : 0;
  const recap = fin && fin.ride ? rideRecap(fin.ride, finMinutes) : null;
  const saveFinish = async () => {
    if (!fin || !fin.ride || finMinutes <= 0) return;
    setFinBusy(true);
    // Kept on the phone first and sent from there (phone-app rule 26), as a lift's finish is.
    const out = await inTime(
      queue(id, {
        finish: {
          ride: true,
          minutes: finMinutes,
          dist: fin.ride.dist,
          elev: fin.ride.elev,
        },
      }),
    );
    setFinBusy(false);
    if (out === "refused") return;
    const actual = {
      dist: fin.ride.dist,
      elev: fin.ride.elev,
      hrs: String(Math.floor(finMinutes / 60)),
      mins: String(finMinutes % 60),
    };
    patchModel((mm) => ({
      ...mm,
      entries: mm.entries.map((e) =>
        idOf(e.av) === id
          ? { ...e, av: { ...e.av, s: "c" as const, actual } }
          : e,
      ),
    }));
    setLive(id, { ...s, clock: null } as LiveState);
    setFin(null);
    // Straight on to writing about it, or to Workout sealed if it's already written about (live-workout rule 37).
    const line = recap ? recap.line : "";
    const entry = model.DIARY[id];
    if (entry)
      router.replace({
        pathname: "/sealed/[id]",
        params: {
          id,
          line,
          wrote: "1",
          mood: entry.mood || "",
          rpe: String(entry.rpe || ""),
        },
      });
    else router.replace({ pathname: "/write/[id]", params: { id, line } });
  };
  // Unmarking asks first: what was recorded goes too, and it's back to its plan.
  const doUnmark = () => {
    setUnmark(false);
    patchModel((mm) => ({
      ...mm,
      entries: mm.entries.map((e) =>
        idOf(e.av) === id
          ? {
              ...e,
              av: {
                ...e.av,
                s: at!.iso === todayIso ? ("t" as const) : ("p" as const),
                actual: null,
              },
            }
          : e,
      ),
    }));
    setNotice("Marked not done.");
    say("Marked not done.");
    sendSave(db, reopenSave(id)).catch(() => setNotice(SIGNAL));
  };
  const restart = () =>
    setLive(id, {
      ...s,
      clock: { elapsed: 0, runningSince: Date.now() },
    } as LiveState);
  const startOver =
    v.timer.canRestart && !done && s.clock
      ? () => {
          if (secs < 60) return restart();
          Alert.alert(
            "Start the timer over?",
            "This starts the timer again from 0:00. You’ve been going for " +
              formatElapsed(secs) +
              ".",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Start over", style: "destructive", onPress: restart },
            ],
          );
        }
      : null;
  const doItTodayNow = () =>
    doItToday({
      db,
      model,
      id,
      todayIso,
      moved: (text) => {
        setNotice(text);
        say(text);
        reload();
      },
      failed: () => setNotice(SIGNAL),
    });
  const question = unmarkQuestion(av);
  const entry = model.DIARY[id];
  const none = () => undefined;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView
        contentContainerStyle={{
          padding: t.space[5],
          paddingBottom: t.space[7],
        }}
      >
        <SyncPill />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Back onPress={leave} />
          {/* A ride's or run's plan is still edited on the web. */}
          <Button
            variant="outline"
            size="sm"
            label="✎ Edit"
            a11y="Edit"
            onPress={() => Linking.openURL(WEB_URL + "/calendar")}
          />
        </View>
        <Micro style={{ marginTop: t.space[4] }}>{typeLabelOf(av)}</Micro>
        <Text
          accessibilityRole="header"
          style={{
            color: t.colors.ink,
            fontSize: t.text["2xl"],
            fontWeight: t.weight.bold,
            marginTop: t.space[1],
          }}
        >
          {av.name}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "baseline",
            gap: t.space[2],
            minHeight: 44,
            marginTop: t.space[4],
            paddingVertical: t.space[2],
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: t.colors.line,
          }}
        >
          <Text
            style={{
              color: t.colors.ink,
              fontSize: t.text.lg,
              fontWeight: t.weight.semibold,
            }}
          >
            {dayLabel}
          </Text>
          {at!.iso === todayIso ? (
            <Body tone="accent" bold>
              Today
            </Body>
          ) : null}
        </View>

        {showCard ? (
          <WorkoutCard
            timerOnly
            v={v}
            glow=""
            a={{
              clock: () => setLive(id, toggleClock(s, Date.now()).s),
              finish: openFinish,
              startOver,
              done: none,
              start: none,
              more: none,
              skipRest: none,
              cancelHold: none,
              holdDone: none,
              undo: none,
              edit: none,
              change: none,
              swap: null,
            }}
          />
        ) : null}

        {isFuture && !done ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: t.space[3],
              marginTop: t.space[3],
            }}
          >
            <Body tone="slate">Doing it now?</Body>
            <Button
              variant="outline"
              size="sm"
              label="Do it today"
              onPress={doItTodayNow}
            />
          </View>
        ) : null}
        {isMissed ? (
          <View
            style={{
              marginTop: t.space[4],
              backgroundColor: t.colors.surface,
              borderRadius: t.radius.lg,
              boxShadow: t.elevation.hairline,
              padding: t.space[4],
              gap: t.space[3],
            }}
          >
            <View>
              <Micro style={{ color: t.colors.slate }}>Not done</Micro>
              <Body style={{ marginTop: t.space[1] }}>
                {"Not done yet · planned for " +
                  DOWFULL[date.getDay()] +
                  ", " +
                  monDay(date) +
                  "."}
              </Body>
            </View>
            <Button label="I did it" onPress={openFinish} />
            <Button
              variant="outline"
              label="Do it today instead"
              onPress={doItTodayNow}
            />
          </View>
        ) : null}

        {notice ? (
          <View
            style={{
              marginTop: t.space[4],
              flexDirection: "row",
              alignItems: "center",
              gap: t.space[2],
              backgroundColor: t.colors.accentTint,
              borderColor: t.colors.accent,
              borderWidth: 1,
              borderRadius: t.radius.md,
              paddingLeft: t.space[3],
            }}
          >
            <Body style={{ flex: 1, paddingVertical: t.space[3] }}>
              {notice}
            </Body>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              onPress={() => setNotice(null)}
              style={{
                minHeight: 44,
                minWidth: 44,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Body tone="muted">✕</Body>
            </Pressable>
          </View>
        ) : null}

        {/* Its figures, and marking it done (once its clock has started, Finish is how it's done). */}
        <View
          style={{
            marginTop: t.space[5],
            backgroundColor: t.colors.surface,
            borderRadius: t.radius.lg,
            boxShadow: t.elevation.hairline,
            padding: t.space[5],
          }}
        >
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              rowGap: t.space[4],
            }}
          >
            {rideStats(av, done).map((st) => (
              <View key={st.label} style={{ width: "50%" }}>
                <Micro style={{ color: t.colors.muted }}>{st.label}</Micro>
                <Text
                  style={{
                    color: t.colors.ink,
                    fontSize: t.text.xl,
                    fontWeight: t.weight.bold,
                    fontVariant: ["tabular-nums"],
                    marginTop: t.space[1],
                  }}
                >
                  {st.value}
                </Text>
                {st.note ? <Body tone="muted">{st.note}</Body> : null}
              </View>
            ))}
          </View>
          {!isFuture && !s.clock ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              onPress={() => (done ? setUnmark(true) : openFinish())}
              style={{
                marginTop: t.space[5],
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: t.space[2],
                borderRadius: t.radius.full,
                borderWidth: 1.5,
                borderColor: done ? t.colors.accent : t.colors.line,
                backgroundColor: t.colors.surface,
                paddingHorizontal: t.space[4],
              }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: t.radius.full,
                  alignItems: "center",
                  justifyContent: "center",
                  ...(done
                    ? { backgroundColor: t.colors.accent }
                    : { borderWidth: 1.5, borderColor: t.colors.outline }),
                }}
              >
                <Text
                  style={{
                    color: done ? t.colors.surface : t.colors.outline,
                    fontSize: t.text.sm,
                    fontWeight: t.weight.bold,
                  }}
                >
                  ✓
                </Text>
              </View>
              <Text
                style={{
                  color: done ? t.colors.accentDeep : t.colors.ink,
                  fontSize: t.text.base,
                  fontWeight: t.weight.semibold,
                }}
              >
                {rideDoneLabel(done, av.ride)}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Down here, only writing about it. */}
        {!isFuture && (done || isPast || entry) ? (
          <View style={{ marginTop: t.space[5] }}>
            <Button
              size="lg"
              label={entry ? "View Chronicle entry" : "Write about it"}
              onPress={() =>
                entry
                  ? router.push({ pathname: "/entry/[id]", params: { id } })
                  : router.push({
                      pathname: "/write/[id]",
                      params: { id, mode: "new" },
                    })
              }
            />
          </View>
        ) : null}
      </ScrollView>

      <Sheet
        open={unmark}
        onClose={() => setUnmark(false)}
        title={question.title}
      >
        <Body tone="muted">{question.body}</Body>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: t.space[2],
            marginTop: t.space[5],
          }}
        >
          <Button
            variant="quiet"
            label="Cancel"
            onPress={() => setUnmark(false)}
          />
          <View style={{ flex: 1 }}>
            <Button tone="danger" label={question.label} onPress={doUnmark} />
          </View>
        </View>
      </Sheet>
      <LeaveSheet
        open={leaveAsk}
        onClose={() => setLeaveAsk(false)}
        onAnswer={(choice, remember) => {
          setLeaveAsk(false);
          if (remember) setSetting("leave", choice);
          if (choice === "pause") pauseHere();
          router.back();
        }}
      />
      <FinishSheet
        open={!!fin}
        draft={fin || { hrs: "", mins: "", editTime: true, wasRunning: false }}
        setDraft={(dd) => fin && setFin({ ...fin, ...dd })}
        recap={recap ? { ...recap, best: "", bests: [] } : null}
        note={fin ? rideFinishNote(fin.start) : ""}
        error=""
        busy={finBusy}
        onKeepGoing={keepGoing}
        cancelLabel={
          fin && !fin.wasRunning && !s.clock ? "Cancel" : "Keep going"
        }
        onSave={saveFinish}
      />
    </SafeAreaView>
  );
}

function Back({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to Calendar"
      onPress={onPress}
      style={{
        minHeight: 48,
        justifyContent: "center",
        paddingRight: t.space[3],
      }}
    >
      <Text
        style={{
          color: t.colors.accentDeep,
          fontSize: t.text.lg,
          fontWeight: t.weight.semibold,
        }}
      >
        ‹ Calendar
      </Text>
    </Pressable>
  );
}
