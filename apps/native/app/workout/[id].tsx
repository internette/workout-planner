import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, BackHandler, Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DOWFULL, MON3 } from '@moonshot/core/constants';
import { formatElapsed, idOf, isTimed, isoOf, monDay, plural, toMinutes } from '@moonshot/core/helpers';
import { didItAll, pastRows, plannedMinutes, savePast, stepPast } from '@moonshot/core/session/past';
import { planSet } from '@moonshot/core/session/setLog';
import { typeLabelOf } from '@moonshot/core/calendar/day';
import { lastTimeLine } from '@moonshot/core/session/setLog';
import { exerciseIdByName } from '@moonshot/core/spellbook/exerciseId';
import { reopenSave } from '@moonshot/core/plan/sessionSaves';
import { areasOf, canUnfinish, finishMinutes, liftRecap, timeChip, timeSavedText, unfinishQuestion, untickedNote } from '@moonshot/core/session/finish';
import { needsLine } from '@moonshot/core/helpers';
import { finishTrial } from '@moonshot/core/readiness/card';
import { Sheet } from '../../src/ui/Sheet';
import { seriesRepeats, seriesWords } from '@moonshot/core/plan/series';
import { canMakeProgram } from '@moonshot/core/spellbook/programScan';
import { endSeries } from '../../src/data/series';
import {
  addTime,
  cancelHold,
  clockSeconds,
  doneSetLive,
  endRest,
  liveView,
  setsBefore,
  startHold,
  tickExercise,
  toggleClock,
  undoSet,
  untickExercise,
  type LiveState,
} from '@moonshot/core/session/live';
import { fixOneSet, openSheet, pencilAria, saveLogFix, saveSheet, withLive, type LaterChange, type SheetDraft } from '@moonshot/core/session/sheet';
import { laterWorkouts } from '@moonshot/core/session/laterWorkouts';
import { backChange } from '@moonshot/core/session/sets';
import { usePlanContext } from '../../src/data/PlanContext';
import { BossCard } from '../../src/boss/BossCard';
import { bossCardOf } from '@moonshot/core/boss/card';
import { sendSave } from '../../src/data/sessions';
import { Button } from '../../src/ui/Button';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';
import { Pips } from '../../src/workout/Countdown';
import { WorkoutCard } from '../../src/workout/WorkoutCard';
import { FinishSheet, type FinishDraft } from '../../src/workout/FinishSheet';
import { LeaveSheet } from '../../src/workout/LeaveSheet';
import { ExerciseSheet, FixRows } from '../../src/workout/ExerciseSheet';
import { FixSet, type FixDraft } from '../../src/workout/FixSet';
import { SwapSheet } from '../../src/workout/SwapSheet';
import { ScanMachine } from '../../src/workout/ScanMachine';
import { doItToday } from '../../src/workout/doToday';
import { keepEarned } from '../../src/data/earned';
import { seenOnSealed } from '../../src/data/ceremonySeen';
import { watchAfterFinish } from '../../src/health/watchSave';
import { WatchCard } from '../../src/health/WatchCard';
import { useWatchLink, type WatchLink } from '../../src/watch/useWatchLink';
import { earnedBetween } from '@moonshot/core/earnedBetween';
import type { Model } from '@moonshot/core/types';
import { MoveDayLine, MoveSheet } from '../../src/workout/MoveSheet';
import { canMoveDay } from '@moonshot/core/session/moveDay';
import type { PhotoScan } from '@moonshot/core/coach/scanWords';
import { playChime, playTick } from '../../src/workout/cue';
import { setSetting, settingsNow, useSettings } from '../../src/data/settings';
import { inTime } from '../../src/data/sync';
import { choiceLine, swapChoices, swapList, swapPool, swapTarget, swapWords, words } from '@moonshot/core/session/swap';
import { historyFor } from '@moonshot/core/session/setLog';
import { splitSide } from '@moonshot/core/sides';
import type { Exercise } from '@moonshot/core/types';
import { SyncPill } from '../../src/ui/SyncPill';
import { takeAfterEdit } from '../../src/workout/afterEdit';
import { finishReadiness } from '@moonshot/core/readiness/card';
import { useChecks } from '../../src/data/ChecksContext';
import { FinishReadiness, FinishTrial } from '../../src/progress/MoveUp';

// Today's lifting workout, as the web's workout page has it (live-workout spec; phone-app spec, rule 18): the date line,
// the workout card (timer, progress, set card, rest), a notice with Undo, and the exercise list with ticks. Edit opens
// the phone's Edit (a ride's plan still opens the web app).

const SIGNAL = 'Your signal dropped before this could save. Try again in a moment.';

export default function Workout() {
  const t = useTheme();
  const router = useRouter();
  const { id, moved } = useLocalSearchParams<{ id: string; moved?: string }>();
  const { model, session, sync, liveOf, setLive, save, queue, db, patchModel, reload } = usePlanContext();
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState<{ text: string; undo?: LiveState; back?: Exercise[]; laterBack?: LaterChange[] } | null>(null);
  // Back from Edit: its notice, "Changes saved." (or saved on the phone), said once.
  useFocusEffect(
    useCallback(() => {
      const text = id ? takeAfterEdit(id) : null;
      if (!text) return;
      setNotice({ text });
      AccessibilityInfo.announceForAccessibility(text);
    }, [id]),
  );
  const [glow, setGlow] = useState('');
  const [fin, setFin] = useState<FinishDraft | null>(null);
  const [finBusy, setFinBusy] = useState(false);
  const [finError, setFinError] = useState('');
  // Correcting a time already recorded (live-workout rule 39), and Mark not done's question beside it.
  const [correcting, setCorrecting] = useState(false);
  const [unmark, setUnmark] = useState(false);
  // The Weekly series chip's panel, and End series' question (calendar spec, Weekly series).
  const [series, setSeries] = useState<'open' | 'ask' | null>(null);
  const [seriesBusy, setSeriesBusy] = useState(false);
  const [sheet, setSheet] = useState<SheetDraft | null>(null);
  const [fixOne, setFixOne] = useState<FixDraft | null>(null);
  const [swapping, setSwapping] = useState<{ name: string; q: string; pick: string | null; scan?: PhotoScan | null } | null>(null);
  const [logFix, setLogFix] = useState<{ name: string; rows: { w: string; r: string }[] } | null>(null);
  // A day gone by: the exercise opened to log its sets, and what I did it ticked off, for Cancel to put back.
  const [past, setPast] = useState<{ name: string; rows: { w: string; r: string }[] } | null>(null);
  const [didItBack, setDidItBack] = useState<LiveState | null>(null);
  // The fenix 7 (watch-app spec): what this page shows goes to the watch, and its presses come back here. Filled in
  // below on every draw. Finish workout from the watch opens the Finish sheet at the clock's time and saves it (rule 7).
  const watchRef = useRef<WatchLink | null>(null);
  const watchLink = useWatchLink(watchRef);
  const [watchFinish, setWatchFinish] = useState(false);
  const saveFinishRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!watchFinish || !fin) return;
    setWatchFinish(false);
    saveFinishRef.current();
  }, [watchFinish, fin]);

  const at = model ? model.entries.find((e) => idOf(e.av) === id) : null;
  const av = at ? at.av : null;
  const base = useMemo(() => (model && av ? model.EXV[av.exKey] || [] : []), [model, av]);
  const s = id ? liveOf(id) : null;
  // Today's changes from the exercise's sheet (its sets and rest) laid over the plan.
  const list = useMemo(() => (s ? withLive(base, s) : base), [base, s]);
  const finished = !!av && !!av.actual && toMinutes(av.actual.hrs, av.actual.mins) > 0;
  const todayIso = isoOf(new Date(now));
  const before = useMemo(() => (model && id ? setsBefore(model, id, todayIso) : {}), [model, id, todayIso]);
  // Readiness on the Finish sheet (progress spec, rule 23): what finishing this workout does to the checks, counted
  // with today's ticks and sets as they are on the page.
  const { checks } = useChecks();
  const finNews = useMemo(
    () =>
      fin && model && id && s && checks?.length
        ? finishReadiness(checks, { ...model, done: { ...model.done, [id]: s.done }, setLog: { ...model.setLog, [id]: s.setLog } }, id, todayIso)
        : null,
    [!!fin, model, id, s, checks, todayIso], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // A Trial's Finish sheet (progress spec, rule 28): its quick checks, and how it went with today's ticks and sets.
  const finTrial = useMemo(
    () => (fin && model && id && s && checks?.length ? finishTrial(checks, { ...model, done: { ...model.done, [id]: s.done }, setLog: { ...model.setLog, [id]: s.setLog } }, id) : null),
    [!!fin, model, id, s, checks], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // Today's session only: the boss being fought, counted with the ticks as they are on the page, so each tick hits it.
  const boss = useMemo(
    () => (model && id && at && at.iso === todayIso ? bossCardOf(s ? { ...model, done: { ...model.done, [id]: s.done }, setLog: { ...model.setLog, [id]: s.setLog } } : model, todayIso) : null),
    [model, id, at?.iso, s?.done, s?.setLog, todayIso], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const v = s && id ? liveView({ id, list, s, finished, now, before, lastTime: (name) => (model ? lastTimeLine(model.entries, model.setLog, id, name, todayIso) : '') }) : null;

  // Moved to today from the Calendar's Do it today instead: said once here, as the web says it on the workout.
  const movedSaid = useRef(false);
  useEffect(() => {
    if (moved && av && !movedSaid.current) {
      movedSaid.current = true;
      setNotice({ text: '“' + av.name + '” moved to today.' });
    }
  }, [moved, av]);

  // The clock, the rest and a timed set move on each second.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, []);

  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);
  const flash = (text: string) => {
    setGlow(text);
    setTimeout(() => setGlow(''), 3000);
  };
  const apply = (step: { s: LiveState; announce?: string; ticks?: { names: string[]; completed: boolean; log?: any } } | null, note?: { text: string; undo?: LiveState; back?: Exercise[]; laterBack?: LaterChange[] }) => {
    if (!step || !id) return;
    setLive(id, step.s);
    say(step.announce || '');
    setNotice(note || null);
    if (step.ticks) save(id, step.ticks);
  };

  // When a rest runs out: it goes, with "Rest's over" on the card for 3 seconds. When a timed set's time starts and
  // when it's up: said, and at 0:00 the set is done, as if Done set was tapped.
  // Each runs out with its chime and a buzz (rules 20 and 24); a timed set's last three seconds tick softly.
  const going = useRef<number>(0);
  const ticked = useRef('');
  useEffect(() => {
    if (!s || !id) return;
    if (s.rest && !s.rest.pausedAt && now >= s.rest.endsAt) {
      apply(endRest(s, list));
      flash("Rest's over");
      playChime('rest');
    } else if (s.hold && !s.hold.pausedAt) {
      if (s.hold.startsAt && now >= s.hold.startsAt && going.current !== s.hold.startsAt) {
        going.current = s.hold.startsAt;
        // Only when it has just started, not when the page comes back to one long since going.
        if (now - s.hold.startsAt < 2000) say('Go. ' + s.hold.total + ' seconds.');
      }
      const left = Math.ceil((s.hold.endsAt - now) / 1000);
      const lead = !!s.hold.startsAt && now < s.hold.startsAt;
      if (!lead && left >= 1 && left <= 3 && ticked.current !== s.hold.endsAt + ':' + left) {
        ticked.current = s.hold.endsAt + ':' + left;
        playTick();
      }
      if (now >= s.hold.endsAt) {
        apply(doneSetLive({ ...s, hold: null }, id, list, s.hold.name, now, finished, !!model?.setLogReady));
        flash("Time's up, set done");
        playChime('hold');
      }
    }
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the screen on during a workout (Settings → During a workout): from Start until it's finished, paused or not.
  const settings = useSettings();
  const clockOn = !!s?.clock && !finished;
  useEffect(() => {
    if (!settings.awake || !clockOn) return;
    void activateKeepAwakeAsync('workout').catch(() => undefined);
    return () => {
      void deactivateKeepAwake('workout').catch(() => undefined);
    };
  }, [settings.awake, clockOn]);

  // Leaving while the clock runs (Back, and Android's back): asks Leave your workout?, unless an answer was given once
  // (Don't ask again, or Settings → During a workout).
  const [leaveAsk, setLeaveAsk] = useState(false);
  const [moving, setMoving] = useState(false);
  const running = !!s?.clock?.runningSince && !finished;
  const pauseHere = () => {
    if (s && s.clock && s.clock.runningSince) apply(toggleClock(s, Date.now()));
  };
  const leave = () => {
    if (!running) return router.back();
    const choice = settingsNow().leave;
    if (choice === 'ask') return setLeaveAsk(true);
    if (choice === 'pause') pauseHere();
    router.back();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!running) return false;
      leave();
      return true;
    });
    return () => sub.remove();
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  // A ride or run has its own page.
  if (av && av.ride && id) return <Redirect href={{ pathname: '/ride/[id]', params: { id } }} />;
  if (!model || !av || !s || !v || !id) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Back onPress={() => router.back()} />
        <Body tone="muted" style={{ marginTop: t.space[5] }}>{model ? 'This workout isn’t on your calendar any more.' : 'Loading…'}</Body>
      </SafeAreaView>
    );
  }

  // Edit for a lift; a ride's or run's plan is still edited on the web.
  const onEdit = () => router.push({ pathname: '/edit/[id]', params: { id: id! } });
  const setLogReady = !!model.setLogReady;
  const clockNow = () => apply(toggleClock(s, Date.now()));
  const doneNow = () => v.setCard && apply(doneSetLive(s, id, list, v.setCard.name, Date.now(), finished, setLogReady));

  // Start over: clears the ticks and starts the clock from zero, asking first when there's something to lose.
  const hasProgress = s.done.length > 0;
  const secs = clockSeconds(s.clock, now);
  const restart = () => {
    const fresh: LiveState = { ...s, done: [], setsDone: {}, setLog: {}, saved: {}, rest: null, hold: null, justDone: null, clock: { elapsed: 0, runningSince: Date.now() } };
    setLive(id, fresh);
    setNotice(null);
    if (finished) {
      patchModel((m) => ({ ...m, entries: m.entries.map((e) => (idOf(e.av) === id ? { ...e, av: { ...e.av, actual: null } } : e)) }));
      sendSave(db, reopenSave(id)).catch(() => setNotice({ text: SIGNAL }));
    }
    if (hasProgress || Object.keys(s.setLog).length) save(id, { names: [], completed: false, log: {} });
  };
  const startOver = v.timer.canRestart && !model.DIARY[id]
    ? () => {
        if (!hasProgress && secs < 60) return restart();
        const title = hasProgress ? 'Start this workout over?' : 'Start the timer over?';
        const body =
          (hasProgress ? 'This clears the ' + plural(s.done.length, 'exercise') + " you've ticked off and starts the timer again from 0:00." : 'This starts the timer again from 0:00.') +
          (secs >= 60 ? " You've been going for " + formatElapsed(secs) + '.' : '') +
          (hasProgress ? " It can't be undone." : '');
        Alert.alert(title, body, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Start over', style: 'destructive', onPress: restart },
        ]);
      }
    : null;

  const [y, m, d] = at!.iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dayLabel = DOWFULL[date.getDay()] + ', ' + MON3[m - 1] + ' ' + d;
  // Its day gone by or still ahead (live-workout rules 42–44): not timed, and ahead, nothing to tick off yet.
  const isPast = at!.iso < todayIso;
  const isFuture = at!.iso > todayIso;
  const allDone = list.length > 0 && list.every((e) => s.done.includes(e.name));
  const showCard = !isFuture && (!!s.clock || (!allDone && !finished && !isPast));
  const isMissed = isPast && !allDone && !hasProgress && !finished && !s.clock;
  const missedNote = 'Not done yet · planned for ' + DOWFULL[date.getDay()] + ', ' + monDay(date) + '.';

  // Do it today (rule 42): moved, the page is today's workout, with the timer waiting for Start.
  const doItTodayNow = () =>
    doItToday({
      db,
      model,
      id,
      todayIso,
      moved: (text) => {
        setNotice({ text });
        say(text);
        reload();
      },
      failed: () => setNotice({ text: SIGNAL }),
    });

  // A day gone by: an exercise opens to fill in its sets (Log sets, or Change sets once done), and Save sets ticks it off.
  const openPast = (name: string) => {
    if (past && past.name === name) return setPast(null);
    const e = list.find((x) => x.name === name);
    if (e) setPast({ name, rows: pastRows(e, s.setLog[name] || []) });
  };
  // Only an exercise counted in weight or reps, not a timed one.
  const pastOk = (name: string) => {
    const e = list.find((x) => x.name === name);
    return isPast && !!e && !isTimed(e.sets);
  };
  const savePastNow = () => {
    if (!past) return;
    const step = savePast(s, list, past.name, past.rows, finished);
    setPast(null);
    if (step) apply(step);
  };

  // Finish workout: the clock stops and the Finish sheet opens at its time (rule 36). Keep going carries the clock on
  // as it was; Save records the workout, and if it doesn't go through, the clock stays to finish from again.
  const recorded = av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0;
  const openFinish = () => {
    const { minutes, correcting: fixing } = finishMinutes(s.clock ? clockSeconds(s.clock, Date.now()) : null, recorded);
    const running = !!s.clock && !!s.clock.runningSince;
    if (running) setLive(id, toggleClock(s, Date.now()).s);
    setCorrecting(fixing);
    setFinError('');
    setFin({ hrs: minutes >= 60 ? String(Math.floor(minutes / 60)) : '', mins: minutes ? String(minutes % 60) : '', editTime: false, wasRunning: running });
  };
  const finMinutes = fin ? toMinutes(fin.hrs, fin.mins) : 0;
  const recap = fin ? liftRecap({ list, done: s.done, setsDone: s.setsDone, setLog: s.setLog, before, minutes: finMinutes }) : null;
  // I did it, on a missed workout: every set logged as planned, then the Finish sheet at the planned length (rule 44).
  const didIt = () => {
    const step = didItAll(s, list, finished);
    setDidItBack(s);
    apply(step, { text: step.notice });
    const planned = plannedMinutes(String(av.time || ''));
    setFinError('');
    setCorrecting(false);
    setFin({ hrs: planned >= 60 ? String(Math.floor(planned / 60)) : '', mins: planned ? String(planned % 60) : '', editTime: false, wasRunning: false });
  };
  const keepGoing = () => {
    const was = fin && fin.wasRunning;
    setCorrecting(false);
    // Cancel, after I did it, takes the sets back off.
    if (didItBack) {
      const back = didItBack;
      setDidItBack(null);
      setFin(null);
      setNotice(null);
      setLive(id, back);
      save(id, { names: back.done, completed: false, log: back.setLog });
      return;
    }
    setFin(null);
    if (was && s.clock && !s.clock.runningSince) setLive(id, toggleClock(s, Date.now()).s);
  };
  const saveFinish = async () => {
    if (!fin || finMinutes <= 0) return;
    setFinBusy(true);
    // Kept on the phone first and sent from there (phone-app rule 26): with no signal, or one too weak to answer in a
    // few seconds, it's saved on the phone and goes on.
    const out = await inTime(queue(id, { finish: { ride: false, minutes: finMinutes } }));
    setFinBusy(false);
    if (out === 'refused') return;
    const hrs = String(Math.floor(finMinutes / 60));
    const mins = String(finMinutes % 60);
    const finished = (m: Model): Model => ({ ...m, entries: m.entries.map((e) => (idOf(e.av) === id ? { ...e, av: { ...e.av, s: 'c' as const, actual: { ...(e.av.actual || { dist: '', elev: '' }), hrs, mins } } } : e)) });
    // A time corrected stays on the page and says so; it never opens the writing page (live-workout rule 37).
    if (correcting) {
      patchModel(finished);
      setFin(null);
      setCorrecting(false);
      const text = timeSavedText(finMinutes, true);
      setNotice({ text });
      AccessibilityInfo.announceForAccessibility(text);
      return;
    }
    // What it earned, for Workout sealed's What you earned (ranks-and-rewards rule 21c).
    const earned = earnedBetween(model, finished(model), todayIso);
    keepEarned({ id, ...earned });
    void seenOnSealed(session.user?.sub || '', earned.seen);
    patchModel(finished);
    // The watch's heart rate and calories for today's workout, saved with it (phone-app rule 68).
    if (at && at.iso === todayIso) void watchAfterFinish(db, model, id, finMinutes, patchModel, true);
    setLive(id, { ...s, clock: null, rest: null, hold: null, justDone: null });
    setFin(null);
    setDidItBack(null);
    // Straight on to writing about it, or to Workout sealed if it's already written about (live-workout rule 37).
    const line = recap ? recap.line : '';
    const entry = model.DIARY[id];
    // The watch says Workout sealed as the page goes (watch-app rule 7).
    watchLink.seal(av.name, finMinutes);
    if (entry) router.replace({ pathname: '/sealed/[id]', params: { id, line, wrote: '1', mood: entry.mood || '', rpe: String(entry.rpe || '') } });
    else router.replace({ pathname: '/write/[id]', params: { id, line } });
  };
  saveFinishRef.current = () => void saveFinish();
  // What the watch shows and what its buttons do: the same as this page's own (watch-app rules 0, 2–7).
  watchRef.current = {
    input: { id, name: av.name, ride: false, view: v, s, finishedMinutes: finished ? recorded : null },
    act: {
      done: () => void doneNow(),
      start: () => v.setCard && apply(startHold(s, id, list, v.setCard.name, Date.now())),
      plus30: () => apply(addTime(s, 30)),
      skip: () => apply({ s: { ...s, rest: null }, announce: '' }),
      pause: clockNow,
      resume: clockNow,
      finish: () => {
        openFinish();
        setWatchFinish(true);
      },
    },
  };

  // End series: the repeats still ahead come off the calendar (needs a connection), then the plan is read again.
  const stopSeries = async () => {
    if (!av.series) return;
    setSeriesBusy(true);
    const ok = await endSeries(db, String(av.series), at!.iso, todayIso, av.seriesDays || []).catch(() => false);
    setSeriesBusy(false);
    setSeries(null);
    const text = ok ? seriesWords.ended : SIGNAL;
    setNotice({ text });
    AccessibilityInfo.announceForAccessibility(text);
    if (ok) reload();
  };

  // Mark not done (rule 39): back to planned (today's stays under way), the recorded time cleared, the ticks kept.
  const unfinish = () => {
    setUnmark(false);
    patchModel((m) => ({ ...m, entries: m.entries.map((e) => (idOf(e.av) === id ? { ...e, av: { ...e.av, s: at!.iso === todayIso ? ('t' as const) : ('p' as const), actual: null } } : e)) }));
    setNotice({ text: 'Marked not done.' });
    AccessibilityInfo.announceForAccessibility('Marked not done.');
    sendSave(db, reopenSave(id)).catch(() => setNotice({ text: SIGNAL }));
  };

  // The exercise's sheet, from the set card's pencil or an exercise's (rules 28–30).
  const lastOf = (name: string) => (model ? lastTimeLine(model.entries, model.setLog, id, name, todayIso) : '');
  const openEdit = (name: string) => {
    setFixOne(null);
    setSheet(openSheet(s, list, name));
  };
  // "Use in later workouts too" (rule 28b): the program's later workouts with this exercise, worked out from the plan.
  const laterOf = (name: string) => (av.program ? laterWorkouts(model.entries, (k) => model.EXV[k] || [], at!, name, todayIso) : { count: 0, last: null });
  const laterLine = (name: string) => {
    const l = laterOf(name);
    if (!l.count) return '';
    const [ly, lm, ld] = (l.last || '').split('-').map(Number);
    return splitSide(name).base + ' in ' + plural(l.count, 'later workout') + (l.last ? ', through ' + monDay(new Date(ly, lm - 1, ld)) : '') + '.';
  };
  // Sends a change to the program's later workouts through the server, which saves it with the web's own code.
  // Kept on the phone and sent from there: the server works out the later workouts' numbers once, then saves them
  // with the web's own code (rule 26).
  const sendLater = (changes: LaterChange[]) =>
    queue(id, { spread: [{ runId: av.program!.runId, entryId: id, todayIso, sets: changes }] }).then((out) => {
      if (out === 'saved') reload();
    });
  const saveEdit = () => {
    if (!sheet) return;
    const step = saveSheet(s, list, sheet, finished, setLogReady, laterOf(sheet.name).count);
    setSheet(null);
    if (!step) return;
    // Undo puts the sets still to do back, and moves the later workouts back by as much.
    apply({ s: step.s, announce: step.notice, ticks: step.ticks }, { text: step.notice, undo: s, laterBack: step.later ? step.later.map(backChange) : undefined });
    if (step.later && av.program) sendLater(step.later);
  };
  const openLogFix = (name: string) => setLogFix({ name, rows: (s.setLog[name] || []).map((x) => ({ w: x.w == null ? '' : String(x.w), r: x.r == null ? '' : String(x.r) })) });
  const saveLogFixNow = () => {
    if (!logFix) return;
    const step = saveLogFix(s, list, logFix.name, logFix.rows, finished, setLogReady);
    setLogFix(null);
    if (step) apply({ s: step.s, announce: step.notice, ticks: step.ticks }, { text: step.notice });
  };
  const openChange = () => {
    const c = v.justDone && v.justDone.change;
    const was = c ? (s.setLog[c.name] || [])[c.index] : null;
    if (c && was) setFixOne({ name: c.name, index: c.index, w: was.w == null ? '' : String(was.w), r: was.r == null ? '' : String(was.r) });
  };
  const saveChange = () => {
    if (!fixOne) return;
    const step = fixOneSet(s, list, fixOne.name, fixOne.index, fixOne.w, fixOne.r, finished, setLogReady);
    setFixOne(null);
    if (step) apply(step);
  };

  // Swap (rules 31–33): for today only, on an exercise not done yet. The session gets the new list on a copy of its own
  // workout; the notice's Undo puts the old list back.
  const canSwap = (name: string) => at!.iso === todayIso && !finished && !s.done.includes(name);
  const lastTop = (name: string) => {
    const h = historyFor(model.entries, model.setLog, name, todayIso)[0];
    return h ? h.top : null;
  };
  const swapView = (() => {
    if (!swapping) return null;
    const tg = swapTarget(list, swapping.name, s.done, s.setsDone);
    if (!tg.first) return null;
    const choices = swapChoices({ first: tg.first, list, pool: swapPool(model.EXV, model.library, model.builtins), q: swapping.q, scan: swapping.scan || null, doneBefore: (n) => historyFor(model.entries, model.setLog, n, todayIso).length > 0 });
    const pick = choices.find((e) => e.name === swapping.pick) || (swapping.q.trim() ? null : choices[0]) || null;
    const w = swapWords({ first: tg.first, pick, left: tg.left, started: tg.started, q: swapping.q, scanned: swapping.scan ? swapping.scan.equipment : null, count: choices.length });
    return {
      pick,
      scanned: swapping.scan ? words(swapping.scan.equipment) : '',
      area: tg.first.areas?.[0] ?? null,
      v: { ...w, pick: pick ? pick.name : '', choices: choices.map((e) => ({ e, line: choiceLine(e, historyFor(model.entries, model.setLog, e.name, todayIso)[0] || null) })) },
    };
  })();
  const putList = (next: Exercise[]) => {
    const key = av.name + '#phone-' + id;
    patchModel((m) => ({ ...m, EXV: { ...m.EXV, [key]: next }, entries: m.entries.map((e) => (idOf(e.av) === id ? { ...e, av: { ...e.av, exKey: key } } : e)) }));
    return queue(id, { swap: next }).then((out) => {
      if (out === 'saved') reload();
    });
  };
  const doSwap = () => {
    if (!swapping || !swapView || !swapView.pick) return;
    const out = swapList({ list: base, name: swapping.name, pick: swapView.pick, done: s.done, setsDone: s.setsDone, lastTop: lastTop(swapView.pick.name) });
    setSwapping(null);
    if (!out) return;
    const was = s;
    const next: LiveState = { ...s, done: out.done, justDone: null, hold: s.hold && out.targets.includes(s.hold.name) ? null : s.hold };
    putList(out.list);
    apply({ s: next, announce: out.text, ticks: { names: out.done, completed: out.done.length === out.list.length, log: s.setLog } }, { text: out.text, undo: was, back: base });
  };

  const card = (
    <WorkoutCard
      v={v}
      glow={glow}
      fix={fixOne ? <FixSet s={s} list={list} f={fixOne} setF={setFixOne} onCancel={() => setFixOne(null)} onSave={saveChange} /> : null}
      a={{
        clock: clockNow,
        finish: openFinish,
        startOver,
        done: doneNow,
        start: () => v.setCard && apply(startHold(s, id, list, v.setCard.name, Date.now())),
        more: () => apply(addTime(s, 30)),
        skipRest: () => apply({ s: { ...s, rest: null }, announce: '' }),
        cancelHold: () => apply(cancelHold(s)),
        holdDone: () => s.hold && apply(doneSetLive({ ...s, hold: null }, id, list, s.hold.name, Date.now(), finished, setLogReady)),
        edit: () => v.setCard && openEdit(v.setCard.name),
        change: openChange,
        swap: v.setCard && canSwap(v.setCard.name) ? () => setSwapping({ name: v.setCard!.name, q: '', pick: null }) : null,
        // "Last time" opens the exercise's History; Back comes back to the workout, still going.
        history: (() => {
          const xid = v.setCard ? exerciseIdByName(model, model.EX, v.setCard.name) : null;
          return xid ? () => router.push({ pathname: '/exercise/[id]', params: { id: xid } }) : null;
        })(),
        undo: () => {
          setFixOne(null);
          const u = undoSet(s, id, list, finished, setLogReady);
          if (u) apply(u, { text: u.notice });
        },
      }}
    />
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Back onPress={leave} />
          <Button variant="outline" size="sm" label="✎ Edit" a11y="Edit" onPress={onEdit} />
        </View>
        <Micro style={{ marginTop: t.space[4] }}>{typeLabelOf(av)}</Micro>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[1] }}>
          {av.name}
        </Text>
        {/* The day on its own line, so it reads as when and not as one more tag. Before it starts, it moves it. */}
        {canMoveDay({ finished, clockStarted: !!s.clock, hasProgress }) ? (
          <MoveDayLine label={dayLabel} today={at!.iso === todayIso} onPress={() => setMoving(true)} />
        ) : (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2], minHeight: 44, marginTop: t.space[4], paddingVertical: t.space[2], borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.colors.line }}>
          <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{dayLabel}</Text>
          {at!.iso === todayIso ? <Body tone="accent" bold>Today</Body> : null}
        </View>
        )}

        {/* Its length (how long it took once finished, which opens Change your time), its areas, and what it needs. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[4] }}>
          {finished ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={timeChip(av.time, recorded) + '. Change what you recorded'}
              onPress={openFinish}
              style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: t.space[1], paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: 1, borderColor: t.colors.outline, backgroundColor: pressed ? t.colors.mist : t.colors.surface })}
            >
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{timeChip(av.time, recorded)}</Text>
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>▾</Text>
            </Pressable>
          ) : (
            <View style={{ minHeight: 32, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: t.colors.mist }}>
              <Text style={{ color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{timeChip(av.time, recorded)}</Text>
            </View>
          )}
          {av.series ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={seriesWords.chip + '. ' + seriesRepeats(av.seriesDays, at!.iso)}
              onPress={() => setSeries('open')}
              style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: t.space[1], paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: pressed ? t.colors.accentHover : t.colors.accent })}
            >
              <Text style={{ color: t.colors.surface, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{'↻ ' + seriesWords.chip}</Text>
              <Text style={{ color: t.colors.surface, fontSize: t.text.sm }}>▾</Text>
            </Pressable>
          ) : null}
          {areasOf(list).map((a) => (
            <View key={a} style={{ minHeight: 32, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: t.colors.mist }}>
              <Text style={{ color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{a}</Text>
            </View>
          ))}
        </View>
        {needsLine(list) ? (
          <View style={{ marginTop: t.space[4] }}>
            <Micro style={{ color: t.colors.slate }}>You’ll need</Micro>
            <Body style={{ marginTop: t.space[1] }}>{needsLine(list)}</Body>
          </View>
        ) : null}

        <WatchCard watch={av.watch} />

        {showCard ? card : null}

        {/* A day ahead: one line, since the date line above already says when it's planned (rule 42). */}
        {isFuture && !allDone ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: t.space[3], marginTop: t.space[3] }}>
            <Body tone="slate">Doing it now?</Body>
            <Button variant="outline" size="sm" label="Do it today" onPress={doItTodayNow} />
          </View>
        ) : null}
        {/* Missed: done after all, just not logged, or done today instead (rule 44). */}
        {isMissed ? (
          <View style={{ marginTop: t.space[4], backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], gap: t.space[3] }}>
            <View>
              <Micro style={{ color: t.colors.slate }}>Not done</Micro>
              <Body style={{ marginTop: t.space[1] }}>{missedNote}</Body>
            </View>
            <Button label="I did it" onPress={didIt} />
            <Button variant="outline" label="Do it today instead" onPress={doItTodayNow} />
          </View>
        ) : null}

        {/* Today's session: each tick hits the boss being fought (ranks spec, rule 11). */}
        {boss ? <BossCard b={boss} live /> : null}

        {notice ? (
          <View style={{ marginTop: t.space[4], flexDirection: 'row', alignItems: 'center', gap: t.space[2], backgroundColor: t.colors.accentTint, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, paddingLeft: t.space[3] }}>
            <Body style={{ flex: 1, paddingVertical: t.space[3] }}>{notice.text}</Body>
            {notice.undo ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setLive(id, notice.undo!);
                  if (notice.back) putList(notice.back);
                  if (notice.laterBack) sendLater(notice.laterBack);
                  const back = notice.undo!;
                  setNotice(null);
                  say('Put back.');
                  save(id, { names: back.done, completed: back.done.length === list.length || finished, log: back.setLog });
                }}
                style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}
              >
                <Body tone="accent" bold>Undo</Body>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => setNotice(null)} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
              <Body tone="muted">✕</Body>
            </Pressable>
          </View>
        ) : null}

        <View style={{ marginTop: t.space[4], gap: t.space[2] }}>
          {v.rows.map((r) => (
            <View key={r.name} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] }}>
              <Pressable
                disabled={!pastOk(r.name)}
                accessibilityRole={pastOk(r.name) ? 'button' : undefined}
                accessibilityState={pastOk(r.name) ? { expanded: !!past && past.name === r.name } : undefined}
                accessibilityLabel={pastOk(r.name) ? (past && past.name === r.name ? 'Close ' : 'Log sets of ') + r.name : undefined}
                onPress={() => openPast(r.name)}
                style={{ flex: 1, minWidth: 0, minHeight: 44 }}
              >
                <Text style={{ color: r.isDone ? t.colors.muted : t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, textDecorationLine: r.isDone ? 'line-through' : 'none' }}>{r.name}</Text>
                <Body tone="muted" style={{ marginTop: t.space[1] }}>
                  {r.detail}
                  {r.bestNote ? <Text style={{ color: t.colors.accentDeep, fontWeight: t.weight.semibold }}>{' · ✦ ' + r.bestNote}</Text> : null}
                </Body>
                {pastOk(r.name) ? (
                  <Body tone="accent" bold style={{ marginTop: t.space[1] }}>
                    {past && past.name === r.name ? 'Close ▴' : r.isDone ? 'Change sets ▾' : 'Log sets ▾'}
                  </Body>
                ) : null}
              </Pressable>
              {canSwap(r.name) && !(v.setCard && v.setCard.name === r.name) ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Swap ' + splitSide(r.name).base + ' for another exercise'}
                  onPress={() => setSwapping({ name: r.name, q: '', pick: null })}
                  style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>⇄</Text>
                </Pressable>
              ) : null}
              {r.edit && !isPast && !isFuture ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={pencilAria(r.name, r.edit === 'fix')}
                  onPress={() => (r.edit === 'fix' ? openLogFix(r.name) : openEdit(r.name))}
                  style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: t.colors.accent, fontSize: t.text.lg }}>✎</Text>
                </Pressable>
              ) : null}
              {isFuture ? null : (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: r.isDone }}
                accessibilityLabel={r.doneAria}
                onPress={() => {
                  const step = r.isDone ? untickExercise(s, list, r.name, finished) : tickExercise(s, list, r.name, finished);
                  if (step) apply(step, { text: step.notice, undo: s });
                }}
                style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ width: 28, height: 28, borderRadius: t.radius.full, borderWidth: 2, borderColor: t.colors.accent, backgroundColor: r.isDone ? t.colors.accent : t.colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                  {r.isDone ? <Text style={{ color: t.colors.surface, fontSize: t.text.base, fontWeight: t.weight.bold }}>✓</Text> : null}
                </View>
              </Pressable>
              )}
              {r.showSets && !isPast && !isFuture ? (
                <View style={{ flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
                  <Pips pips={r.pips} />
                  <Body tone="slate">{r.setsLabel}</Body>
                </View>
              ) : null}
              {past && past.name === r.name ? <PastLog e={list.find((x) => x.name === r.name)!} rows={past.rows} setRows={(rows) => setPast({ ...past, rows })} onCancel={() => setPast(null)} onSave={savePastNow} /> : null}
            </View>
          ))}
        </View>
      </ScrollView>
      {sheet ? <ExerciseSheet s={s} list={list} draft={sheet} setDraft={setSheet} lastTime={lastOf(sheet.name)} later={laterLine(sheet.name)} onCancel={() => setSheet(null)} onSave={saveEdit} /> : null}
      {swapView && swapping ? (
        <SwapSheet
          v={swapView.v}
          q={swapping.q}
          setQ={(q) => setSwapping({ ...swapping, q, pick: null })}
          setPick={(pick) => setSwapping({ ...swapping, pick })}
          onCancel={() => setSwapping(null)}
          onSwap={doSwap}
          scan={
            <ScanMachine
              scanned={swapView.scanned}
              area={swapView.area}
              online={!(sync.pill && sync.pill.tone === 'offline')}
              idToken={session.idToken}
              onScan={(scan) => setSwapping((sw) => (sw ? { ...sw, scan, q: '', pick: null } : sw))}
            />
          }
        />
      ) : null}
      {logFix ? <LogFixSheet s={s} list={list} f={logFix} setF={setLogFix} onCancel={() => setLogFix(null)} onSave={saveLogFixNow} /> : null}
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
          setNotice({ text });
          say(text);
          reload();
        }}
      />
      <LeaveSheet
        open={leaveAsk}
        onClose={() => setLeaveAsk(false)}
        onAnswer={(choice, remember) => {
          setLeaveAsk(false);
          if (remember) setSetting('leave', choice);
          if (choice === 'pause') pauseHere();
          router.back();
        }}
      />
      <FinishSheet
        open={!!fin}
        draft={fin || { hrs: '', mins: '', editTime: false, wasRunning: false }}
        setDraft={setFin}
        recap={recap}
        note={untickedNote(list.length, list.filter((e) => s.done.includes(e.name)).length)}
        error={finError}
        busy={finBusy}
        onKeepGoing={keepGoing}
        cancelLabel={didItBack ? 'Cancel' : 'Keep going'}
        onSave={saveFinish}
        extra={fin ? <><FinishTrial trial={finTrial} /><FinishReadiness news={finNews} /></> : null}
        correcting={correcting}
        onUnfinish={correcting && canUnfinish(list.filter((e) => s.done.includes(e.name)).length, list.length) ? () => { setFin(null); setCorrecting(false); setUnmark(true); } : undefined}
      />
      {/* The Weekly series chip: when it repeats, with End series, which asks first. */}
      <Sheet open={series === 'open'} onClose={() => setSeries(null)} title={seriesWords.chip}>
        <Body>{av.series ? seriesRepeats(av.seriesDays, at!.iso) : ''}</Body>
        <Body tone="muted" style={{ marginTop: t.space[1] }}>{seriesWords.aside}</Body>
        {model && canMakeProgram(model, av) ? (
          <View style={{ alignSelf: 'flex-start', marginTop: t.space[4] }}>
            <Button
              variant="outline"
              size="sm"
              label="Make this a program"
              onPress={() => {
                setSeries(null);
                router.push('/program-scan');
              }}
            />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.space[4] }}>
          <Pressable accessibilityRole="button" onPress={() => setSeries('ask')} style={{ minHeight: 44, justifyContent: 'center', paddingRight: t.space[3] }}>
            <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{seriesWords.end}</Text>
          </Pressable>
          <Button variant="quiet" label="Close" onPress={() => setSeries(null)} />
        </View>
      </Sheet>
      <Sheet open={series === 'ask'} onClose={() => setSeries(null)} title={seriesWords.title}>
        <Body tone="muted">{seriesWords.body}</Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setSeries(null)} />
          <View style={{ flex: 1 }}>
            <Button tone="danger" label={seriesWords.end} onPress={stopSeries} busy={seriesBusy} disabled={seriesBusy} />
          </View>
        </View>
      </Sheet>
      {/* Mark not done, from Change your time (live-workout rule 39): the time is cleared, the ticks stay. */}
      <Sheet open={unmark} onClose={() => setUnmark(false)} title={unfinishQuestion.title}>
        <Body tone="muted">{unfinishQuestion.body}</Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setUnmark(false)} />
          <View style={{ flex: 1 }}>
            <Button tone="danger" label={unfinishQuestion.label} onPress={unfinish} />
          </View>
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

/** A day gone by's exercise, opened: each set's weight and reps, with − and +, then Cancel or Save sets (rule 43). */
function PastLog({ e, rows, setRows, onCancel, onSave }: { e: Exercise; rows: { w: string; r: string }[]; setRows: (rows: { w: string; r: string }[]) => void; onCancel: () => void; onSave: () => void }) {
  const t = useTheme();
  const plan = planSet(e);
  const labels = rows.map((_, i) => ({ label: 'Set ' + (i + 1), weight: plan.w != null, reps: plan.r != null }));
  return (
    <View style={{ flexBasis: '100%' }}>
      <FixRows e={e} rows={rows} labels={labels} onChange={setRows} step={(cur, key, dir) => stepPast(e, cur, key, dir)} aria={{ less: 'Lighter', more: 'Heavier' }} />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
        <Button variant="quiet" label="Cancel" onPress={onCancel} />
        <Button size="sm" label="Save sets" onPress={onSave} />
      </View>
    </View>
  );
}

function Back({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back to Calendar" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingRight: t.space[3] }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Calendar</Text>
    </Pressable>
  );
}

/** A finished exercise's done sets, from its pencil in the list (rule 30): a row for each, then Save sets. */
function LogFixSheet({ s, list, f, setF, onCancel, onSave }: { s: LiveState; list: ReturnType<typeof withLive>; f: { name: string; rows: { w: string; r: string }[] }; setF: (f: { name: string; rows: { w: string; r: string }[] }) => void; onCancel: () => void; onSave: () => void }) {
  const t = useTheme();
  const e = list.find((x) => x.name === f.name);
  if (!e) return null;
  const logged = s.setLog[f.name] || [];
  const labels = f.rows.map((_, i) => ({ label: 'Set ' + (i + 1), weight: !!logged[i] && logged[i].w != null, reps: !!logged[i] && logged[i].r != null }));
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
          <ScrollView contentContainerStyle={{ padding: t.space[6], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{e.name}</Text>
            <Body tone="muted" style={{ marginTop: t.space[1] }}>Fixes what you logged. The plan stays as it is.</Body>
            <FixRows e={e} rows={f.rows} labels={labels} onChange={(rows) => setF({ ...f, rows })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Cancel" onPress={onCancel} />
              <View style={{ flex: 1 }}>
                <Button label="Save sets" onPress={onSave} />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
