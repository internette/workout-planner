import { BossCard } from "../../src/boss/BossCard";
import { bossCardOf } from "@moonshot/core/boss/card";
import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  BackHandler,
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
import { keepEarned } from "../../src/data/earned";
import { seenOnSealed } from "../../src/data/ceremonySeen";
import { saveWatch, watchAfterFinish } from "../../src/health/watchSave";
import { WatchOffer } from "../../src/health/WatchOffer";
import { addFromWatch } from "../../src/health/watchAdd";
import {
  takenIds,
  watchActual,
  watchAddedText,
  watchOffer,
  type WatchStats,
  type WatchWorkout,
} from "@moonshot/core/health/watch";
import { WatchCard } from "../../src/health/WatchCard";
import { useWatchLink, type WatchLink } from "../../src/watch/useWatchLink";
import { earnedBetween } from "@moonshot/core/earnedBetween";
import type { Model } from "@moonshot/core/types";
import { MoveDayLine, MoveSheet } from "../../src/workout/MoveSheet";
import { canMoveDay } from "@moonshot/core/session/moveDay";
import { FinishSheet, type FinishDraft } from "../../src/workout/FinishSheet";
import { LeaveSheet } from "../../src/workout/LeaveSheet";
import { WorkoutCard } from "../../src/workout/WorkoutCard";
import { Vibration } from "react-native";
import * as Location from "expo-location";
import {
  bossFightOn,
  collecting,
  glimmersInReach,
  justFoundOf,
  pouchOf,
  pouchRows,
  glimmerRow,
  FINDS_CONFLICT,
  pouchStars,
  pouchWords,
  startNote,
  stopQuestion,
  unopenedNote,
} from "@moonshot/core/moonwalk/card";
import { FINDS } from "@moonshot/core/moonwalk/catalog";
import { todayEffect } from "@moonshot/core/moonwalk/effects";
import { glimmerDay } from "@moonshot/core/moonwalk/glimmers";
import {
  addFix,
  MAX_STARS,
  newTrack,
  starsOf,
  type Fix,
} from "@moonshot/core/moonwalk/track";
import { MoonwalkCard, PouchSheet } from "../../src/moonwalk/MoonwalkCard";
import { MoonwalkMap } from "../../src/moonwalk/MoonwalkMap";
import {
  addPending,
  clearPending,
  dropTrack,
  knownCells,
  moonwalkNow,
  setTrack,
  takeGlimmer,
  takenToday,
  useMoonwalkState,
  type Pending,
} from "../../src/moonwalk/tracks";

// A ride's or run's workout page, as the web's (live-workout spec, rule 41; phone-app spec, rule 19): the date line,
// the workout timer (Start, Pause, Finish and Start over), its figures (Distance, Duration, Elevation, Effort: as
// planned, then as ridden with the plan beside what differs) with Mark ride complete or Ride completed, and Write about
// it once it's done. Marking it complete is finishing it: the Finish sheet, filled in from the clock or the plan, with
// the distance and climb. A day gone by offers I did it; a day ahead, Do it today. Edit opens the phone's Edit for
// its plan (rule 49). Moonwalk (rule 50): the card that finds things as you go by GPS, and the pouch once it's finished.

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
  const [moving, setMoving] = useState(false);
  // Moonwalk: what's kept for this account, the glimmer just found, the pouch once opened, and Stop's question.
  const sub = session.user?.sub || "";
  const mw = useMoonwalkState(sub);
  const [justFound, setJustFound] = useState<{
    findId: number;
    isNew: boolean;
    at: number;
  } | null>(null);
  const [pouch, setPouch] = useState<{
    title: string;
    note: string;
    finds: {
      key: string;
      name: string;
      rarity: (typeof FINDS)[number]["rarity"];
      isNew: boolean;
    }[];
    firstSet: number;
    then: (() => void) | null;
  } | null>(null);
  const [stopAsk, setStopAsk] = useState<ReturnType<typeof stopQuestion>>(null);
  const [pouchBusy, setPouchBusy] = useState(false);
  // The fenix 7 (watch-app spec, rule 8): the clock and pause, resume and finish, filled in below on every draw.
  const watchRef = useRef<WatchLink | null>(null);
  const watchLink = useWatchLink(watchRef);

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

  // Follows GPS for the session being collected while its clock runs and this page is open (moonwalk spec, rules 1
  // and 6): each fix goes to its track, and a glimmer within reach is picked up and saved at once.
  const collectingNow =
    !!id && !!mw.tracks[id] && running && !!model?.moonwalkReady;
  useEffect(() => {
    if (!collectingNow || !id) return;
    let gone = false;
    let watch: Location.LocationSubscription | null = null;
    const fail = (error: string) => {
      const t = moonwalkNow().tracks[id];
      if (t && t.error !== error) setTrack(id, { ...t, error });
    };
    const onFix = (f: Fix) => {
      const t = moonwalkNow().tracks[id];
      if (!t) return;
      const known = knownCells();
      const next = addFix({ ...t, error: undefined }, f, (c) => known.has(c));
      setTrack(id, next);
      const fx = todayEffect(model);
      const day = glimmerDay();
      const picked: Pending[] = glimmersInReach(next, fx, takenToday(day)).map(
        (g) => {
          takeGlimmer(day, g.key);
          Vibration.vibrate(80);
          const isNew = !(model?.found || []).some(
            (r) => r.findId === g.findId,
          );
          setJustFound({ findId: g.findId, isNew, at: Date.now() });
          AccessibilityInfo.announceForAccessibility(
            "You found " + FINDS[g.findId].name + ".",
          );
          return { findId: g.findId, slot: g.slot };
        },
      );
      picked.forEach((p) => addPending(id, p));
      void sendGlimmers();
    };
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (gone) return;
      if (perm.status !== "granted")
        return fail(
          "Location is off for Moonshot. Turn it on in your phone’s settings to collect.",
        );
      try {
        watch = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 5000,
            distanceInterval: 5,
          },
          (p) =>
            onFix({
              lat: p.coords.latitude,
              lon: p.coords.longitude,
              acc: p.coords.accuracy ?? 999,
              t: p.timestamp || Date.now(),
            }),
        );
        if (gone) watch.remove();
      } catch {
        fail("Can’t find where you are right now. Moonwalk keeps trying.");
      }
    })();
    return () => {
      gone = true;
      watch?.remove();
    };
  }, [collectingNow, id]); // eslint-disable-line react-hooks/exhaustive-deps
  // "You found …" shows for six seconds, as on the web.
  useEffect(() => {
    if (!justFound) return;
    const timer = setTimeout(() => setJustFound(null), 6000);
    return () => clearTimeout(timer);
  }, [justFound]);

  // Glimmers picked up are saved at once; any that didn't get through wait and go again with the next fix.
  const sendGlimmers = async () => {
    if (!id) return;
    const waiting = moonwalkNow().pending[id] || [];
    if (!waiting.length) return;
    const r = await db.from("moonwalk_finds").upsert(
      waiting.map((p) => glimmerRow(id, p.findId, p.slot)),
      { onConflict: FINDS_CONFLICT, ignoreDuplicates: true },
    );
    if (r.error) return;
    clearPending(id, waiting);
    const at = new Date().toISOString();
    patchModel((mm) => ({
      ...mm,
      found: mm.found.concat(
        waiting.map((p) => ({
          id: "",
          slot: p.slot,
          findId: p.findId,
          source: "glimmer" as const,
          entryId: id,
          at,
          spent: false,
        })),
      ),
    }));
  };

  // Opens a tracked session's pouch: draws it, saves it, and shows it. The track goes once it's saved; if it doesn't
  // save, the session is finished all the same and its card offers to open the pouch again (rule 5).
  const openPouch = async (then: (() => void) | null) => {
    const t = id ? moonwalkNow().tracks[id] : null;
    if (!id || !t || !model || !model.moonwalkReady) return false;
    setPouchBusy(true);
    await sendGlimmers();
    const fx = todayEffect(model);
    const finds = pouchOf(
      id,
      t,
      model.found,
      bossFightOn(model, isoOf(new Date())),
      fx,
    );
    const r = finds.length
      ? await db.from("moonwalk_finds").upsert(
          pouchRows(
            id,
            finds.map((f) => f.id),
          ),
          { onConflict: FINDS_CONFLICT, ignoreDuplicates: true },
        )
      : { error: null };
    setPouchBusy(false);
    if (r.error) return false;
    dropTrack(id, true);
    void reload();
    const words = pouchWords({ finds, miles: t.miles, ride: t.ride });
    setPouch({
      ...words,
      finds: finds.map((f, i) => ({
        key: f.id + "-" + i,
        name: FINDS[f.id].name,
        rarity: FINDS[f.id].rarity,
        isNew: f.isNew,
      })),
      firstSet: finds[0] ? FINDS[finds[0].id].set : 0,
      then,
    });
    return true;
  };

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
  const boss = at!.iso === todayIso ? bossCardOf(model, todayIso) : null;
  const isFuture = at!.iso > todayIso;
  const showCard = !isFuture && (!!s.clock || (!done && !isPast));
  const isMissed = isPast && !done && !s.clock;
  const secs = clockSeconds(s.clock, now);

  // Moonwalk's card (moonwalk spec, rules 1–6): a Run/Walk or Cycling session today, not done yet, or one whose pouch
  // didn't open when it was finished.
  const track = mw.tracks[id] || null;
  const mwRide = !av.ride.run;
  const fx = todayEffect(model);
  const canCollect =
    !!model.moonwalkReady && av.s === "t" && at!.iso === todayIso && !done;
  const unopened =
    !!model.moonwalkReady && !!track && done && starsOf(track) > 0;
  const mwCard = unopened
    ? {
        kind: "unopened" as const,
        note: unopenedNote(pouchStars(track!, fx)),
        busy: pouchBusy,
        onOpen: () => void openPouch(null),
      }
    : !canCollect
      ? null
      : !track
        ? {
            kind: "start" as const,
            note: startNote(mwRide),
            onStart: () =>
              setTrack(id, {
                ...newTrack(mwRide),
                boss: bossFightOn(model, todayIso),
              }),
          }
        : (() => {
            const c = collecting({
              track,
              fx,
              gone: takenToday(glimmerDay()),
              clock: !s.clock
                ? "none"
                : !s.clock.runningSince
                  ? "paused"
                  : "running",
            });
            const found =
              justFound && Date.now() - justFound.at < 6000
                ? justFoundOf(justFound.findId, justFound.isNew)
                : null;
            return {
              kind: "collecting" as const,
              miles: c.miles,
              justFound: found
                ? { name: found.name, rarity: found.rarity, line: found.line }
                : null,
              map: c.map ? (
                <MoonwalkMap
                  lat={c.map.lat}
                  lon={c.map.lon}
                  glimmers={c.map.glimmers}
                />
              ) : null,
              nearby: c.nearby,
              compass: c.compassLine,
              charmNote: c.charmNote,
              stars: c.stars,
              maxStars: MAX_STARS,
              next: c.next,
              newMiles: c.newMiles,
              status: c.status,
              error: !!track.error,
              onStop: () => {
                const q = stopQuestion(track, c.stars);
                if (!q) dropTrack(id, false);
                else setStopAsk(q);
              },
            };
          })();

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
  // What the watch shows and what its menu does (watch-app rule 8): Finish opens the Finish sheet here, for the distance.
  watchRef.current = {
    input: { id, name: av.name, ride: true, view: v, s, finishedMinutes: done ? toMinutes(av.actual?.hrs || "0", av.actual?.mins || "0") || null : null },
    act: {
      pause: () => setLive(id, toggleClock(s, Date.now()).s),
      resume: () => setLive(id, toggleClock(s, Date.now()).s),
      finish: openFinish,
    },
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
    // Finished is completed, as the save says, so it counts as done straight away.
    const finished = (mm: Model): Model => ({
      ...mm,
      rideDone: { ...mm.rideDone, [id]: true },
      entries: mm.entries.map((e) =>
        idOf(e.av) === id
          ? { ...e, av: { ...e.av, s: "c" as const, actual } }
          : e,
      ),
    });
    // What it earned, for Workout sealed's What you earned (ranks-and-rewards rule 21c).
    const earned = earnedBetween(model, finished(model), todayIso);
    keepEarned({ id, ...earned });
    void seenOnSealed(session.user?.sub || "", earned.seen);
    patchModel(finished);
    // The watch's heart rate and calories for today's ride or run, saved with it (phone-app rule 68).
    if (at && at.iso === todayIso)
      void watchAfterFinish(db, model, id, finMinutes, patchModel, false);
    setLive(id, { ...s, clock: null } as LiveState);
    setFin(null);
    // The watch says Workout sealed as the page goes (watch-app rule 7).
    watchLink.seal(av!.name, finMinutes);
    // Straight on to writing about it, or to Workout sealed if it's already written about (live-workout rule 37). A
    // session collected by Moonwalk opens its pouch first.
    const line = recap ? recap.line : "";
    const entry = model.DIARY[id];
    const goOn = () => {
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
    if (mw.tracks[id] && (await openPouch(goOn))) return;
    goOn();
  };
  // Use it for this run: the watch's run or ride marks it done with its figures, as Finish saves them, and its heart
  // rate and calories go with it (phone-app rule 69). It stays on this page and says so.
  const useWatch = async (w: WatchWorkout, hr: WatchStats | null) => {
    if (!av || !model) return;
    const a = watchActual(w);
    const out = await inTime(
      queue(id, {
        finish: { ride: true, minutes: a.minutes, dist: a.dist, elev: a.elev },
      }),
    );
    if (out === "refused") return;
    const actual = {
      dist: a.dist,
      elev: a.elev,
      hrs: String(Math.floor(a.minutes / 60)),
      mins: String(a.minutes % 60),
    };
    patchModel((mm) => ({
      ...mm,
      rideDone: { ...mm.rideDone, [id]: true },
      entries: mm.entries.map((e) =>
        idOf(e.av) === id
          ? { ...e, av: { ...e.av, s: "c" as const, actual } }
          : e,
      ),
    }));
    void saveWatch(
      db,
      model,
      id,
      hr || { avgHr: null, maxHr: null, cal: null, from: w.id, start: w.start, end: w.end },
      patchModel,
    );
    const text = watchOffer(av, w, null, todayIso).done;
    setNotice(text);
    AccessibilityInfo.announceForAccessibility(text);
  };
  // + Add on Also on your watch today: a session of its own on today, already done (phone-app rule 70).
  const addWatch = async (w: WatchWorkout) => {
    if (!model) return;
    const ok = await addFromWatch(db, session.idToken, model, w, todayIso);
    const text = ok ? watchAddedText(w) : SIGNAL;
    if (ok) await reload();
    setNotice(text);
    AccessibilityInfo.announceForAccessibility(text);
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
          <Button
            variant="outline"
            size="sm"
            label="✎ Edit"
            a11y="Edit"
            onPress={() =>
              router.push({ pathname: "/edit/[id]", params: { id: id! } })
            }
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
        {/* Before it starts, the day line moves it (calendar spec, rule 23). */}
        {canMoveDay({
          finished: done,
          clockStarted: !!s.clock,
          hasProgress: done,
        }) ? (
          <MoveDayLine
            label={dayLabel}
            today={at!.iso === todayIso}
            onPress={() => setMoving(true)}
          />
        ) : (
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
        )}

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

        {/* Today's session: the boss being fought (ranks spec, rule 11). */}
        {boss ? <BossCard b={boss} live /> : null}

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

        {done ? <WatchCard watch={av.watch} /> : null}
        {!s.clock && at && at.iso === todayIso ? (
          <WatchOffer
            av={av}
            todayIso={todayIso}
            taken={takenIds(model!.entries)}
            onUse={useWatch}
            onAdd={addWatch}
          />
        ) : null}

        {mwCard ? <MoonwalkCard v={mwCard} /> : null}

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

      <MoveSheet
        open={moving}
        onClose={() => setMoving(false)}
        db={db}
        model={model}
        id={id}
        name={av.name}
        program={av.program}
        fromIso={at!.iso}
        moved={(text) => {
          setMoving(false);
          setNotice(text);
          say(text);
          reload();
        }}
      />
      <PouchSheet
        pouch={pouch}
        onDone={() => {
          const then = pouch?.then;
          setPouch(null);
          then?.();
        }}
        onStarbook={() => {
          const then = pouch?.then;
          setPouch(null);
          // The Starbook, open at the set of the first Find in the pouch.
          router.push({
            pathname: "/starbook",
            params: { set: String(pouch?.firstSet ?? 0) },
          });
          then?.();
        }}
      />
      <Sheet
        open={!!stopAsk}
        onClose={() => setStopAsk(null)}
        title={stopAsk ? stopAsk.title : ""}
      >
        {stopAsk ? (
          <View>
            <Body tone="slate" style={{ marginTop: t.space[2] }}>
              {stopAsk.body}
            </Body>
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
                label={stopAsk.cancelLabel}
                onPress={() => setStopAsk(null)}
              />
              <View style={{ flex: 1 }}>
                <Button
                  tone="danger"
                  label={stopAsk.label}
                  onPress={() => {
                    setStopAsk(null);
                    dropTrack(id, false);
                  }}
                />
              </View>
            </View>
          </View>
        ) : null}
      </Sheet>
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
