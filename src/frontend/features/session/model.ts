import { exerciseIdByName as exerciseIdOf } from '@moonshot/core/spellbook/exerciseId';
import { typeLabelOf } from '@/frontend/components/KindTag';
import { isoAdd, lighterOn, shortDay as shortDayOf } from '@/frontend/shared/lighterWeek';
import { programPlace } from '@moonshot/core/programs';
import { DOWFULL } from '@moonshot/core/constants';
import { dayShort, digitsOnly, shortDay, exLine, isoMonthDay, isoOf, formatElapsed, idOf, longDay, monDay, monthPatch, newWorkoutPatch, noticePatch, numericOnly, plural, questSeed, rollMinutes, toMinutes } from '@/frontend/shared/helpers';
import { afterFinish } from '@/frontend/features/chronicle/afterFinish';
import { iconSvg, typeIcon } from '@/frontend/shared/icons';
import * as db from '@/frontend/data/plannerData';
import type { Ctx } from '../planner/store/types';
import { DEFAULT_ZONE } from '@moonshot/core/planDraft';
import { splitSide } from '@moonshot/core/sides';
import type { Entry, Exercise, LoggedSet } from '@moonshot/core/types';
import { weightStep } from '@moonshot/core/weightSteps';
import { doneLine, lastTimeLine, offPlan, planSet, setLabel, typedSet } from '@moonshot/core/session/setLog';
import { setsIn, setsRestLine, sheetNumbers, stillToDo, timeIn, todayFields } from '@moonshot/core/session/sets';
import { setsFor } from './sets';
import { bestIn, bestValue, bestsIn } from '@moonshot/core/session/bests';
import { swapFor } from './swap';
import { leaveRunningWorkout, pausedClock } from './leave';
import { clockPatch } from '@moonshot/core/session/clock';
import { dropTrack, openPouch } from '../moonwalk/model';
import { milesText } from '@moonshot/core/moonwalk/track';
import type { DayStatus } from '@moonshot/design-system/status-dot';

// The day card and the workout detail screen (today's quest, exercise preview, completion).
export function workoutVals(ctx: Ctx) {
  const {
    logic,
    actFor,
    selDay,
    mi,
    selAct,
    nameOf,
    selRide,
    rideDone,
    selList,
    doneCount,
    st,
    questCleared,
    listKey,
    srcAct,
    hasEntry,
    selDate,
    doneSel,
    isCycleView,
    timerKey,
    timerState,
    timerRunning,
    timerElapsedSec,
    dayEntries,
    isDoneEntry,
    instList,
    TODAY_M,
    TODAY_D,
    DIARY,
    actualMinutes,
    minText,
    distOf,
    timeOf,
    TK,
    Y,
  } = ctx;
  // A session on a day still ahead can't be done yet: starting it early would count it for that day. It can be moved
  // to today instead, and started there.
  const isFutureDay = mi * 100 + selDay > TK;
  const isPastDay = mi * 100 + selDay < TK;
  // "Sat 26": the day a session is on.
  const leaveDay = (id) => {
    const x = logic.model.entries.find((e) => e.av.id === id);
    if (!x) return 'its day';
    const dt = new Date(Y, x.m, x.d);
    return dayShort(dt) + ' ' + x.d;
  };
  const doToday = (av, sure = false) => {
    if (!av) return;
    const id = idOf(av);
    // Already on today: moving this one too would put it there twice, so ask first.
    if (!sure && logic.model.entries.some((x) => x.m === TODAY_M && x.d === TODAY_D && x.av.name === av.name && x.av.id !== id))
      return logic.s({
        confirm: {
          kind: 'doToday',
          title: '“' + nameOf(av.name) + '” is already on today',
          body: 'Moving this one to today too puts it there twice.',
          label: 'Move it to today',
          // Not a destructive choice, so neither button is red, and staying names the day it stays on.
          safe: true,
          cancelLabel: 'Leave it on ' + leaveDay(id),
          then: () => doToday(av, true),
        },
      });
    logic.saveOnce(
      'move',
      () =>
        db.updateWorkout({
          entryId: id,
          workoutId: av.workoutId,
          moveTo: ctx.isoToday,
          exercises: { update: [], removeIds: [], add: [] },
          repeatDates: [],
        }),
      {
        screen: 'detail',
        seg: 'Day',
        creating: false,
        ...monthPatch(TODAY_M),
        day: TODAY_D,
        entryId: id,
        // Only moved: the timer waits for Start, in case it was just the day that changed.
        ...noticePatch('“' + nameOf(av.name) + '” moved to today.', 'detail'),
      },
    );
  };
  const goDetail = () => logic.nav({ screen: 'detail', creating: false });
  // The quest belongs to the day, so on a day with several workouts it is cleared once all of them are.
  const dayCleared = dayEntries.length > 1 ? dayEntries.every(isDoneEntry) : questCleared;
  // A program's last session day gets its finale for a quest: the name of the program that ends here.
  const finale = (() => {
    const key = mi * 100 + selDay;
    const ending = dayEntries.find(
      // In its last week, so a program ended early (its later sessions gone) has no finale on the day it stopped.
      (a) =>
        a.program &&
        a.program.week === a.program.weeks &&
        !logic.model.entries.some((x) => x.av.program?.runId === a.program!.runId && x.m * 100 + x.d > key),
    );
    return ending ? ending.program!.name : '';
  })();
  // More than one of the program's sessions on its last day: the quest speaks of them all.
  const finaleMany = !!finale && dayEntries.filter((a) => a.program?.name === finale).length > 1;
  // A rest or timed set pauses and resumes with the clock.
  const setTimer = (patch) => logic.s(clockPatch(st, timerKey, patch));
  const startTimer = () => setTimer({ elapsed: 0, runningSince: Date.now() });
  const pauseTimer = () => setTimer({ elapsed: timerElapsedSec, runningSince: null });
  const resumeTimer = () => setTimer({ elapsed: timerElapsedSec, runningSince: Date.now() });
  // "Finish workout & log it" (and reopening what you already logged) means the clock's job is done —
  // stop it here rather than leaving it running unnoticed under the diary screen.
  // An entry that already exists opens to read, with its own mood and effort. A new one starts from a clean form,
  // never from whatever mood and effort were last on screen.
  const goDiary = () => {
    if (timerRunning) pauseTimer();
    const logged = DIARY[listKey];
    logic.nav(
      Object.assign(
        { screen: 'diary' as const, diaryFrom: 'day' as const, diaryEdit: false, entryNote: null, finishWrite: null },
        logged ? { mood: logged.mood, rpe: logged.rpe } : { mood: null, rpe: null },
      ),
    );
  };
  // Leaving the detail screen while the clock is running asks first, so a stray tap on a nav item can't
  // silently keep it running unattended (or lose track of it). Both the nav guard (chrome.ts) and this
  // screen's own Back arrow route through the same prompt.
  const askThenGo = (proceed) => {
    if (st.screen === 'detail' && timerRunning) return leaveRunningWorkout(ctx, proceed);
    proceed();
  };
  // Starting never touches what's already ticked: it only starts the clock (if it isn't going) and opens the workout.
  const startWorkout = () => {
    if (!timerState) startTimer();
    goDetail();
  };
  const continueWorkout = () => {
    if (!timerRunning) resumeTimer();
    goDetail();
  };
  // Restarting starts the clock from zero and clears the ticks. That can't be undone, so it asks first when there's
  // anything to lose: something ticked, or a minute or more on the clock. Otherwise it just restarts.
  const hasProgress = !!selAct && (selRide ? rideDone : doneCount > 0);
  const doRestart = () => {
    startTimer();
    // Its sets start again too, with no rest going.
    logic.s({
      setsDone: Object.assign({}, st.setsDone, { [listKey]: {} }),
      // What its sets were goes with them.
      setLog: Object.assign({}, st.setLog, { [listKey]: {} }),
      setDraft: null,
      ...(st.rest && st.rest.id === listKey ? { rest: null } : {}),
      ...(st.hold && st.hold.id === listKey ? { hold: null } : {}),
    });
    // Starting over also undoes Finish: what it recorded belonged to the go being thrown away.
    if (selAct && actualMinutes(selAct) > 0) logic.save(() => db.reopenSession(idOf(selAct)));
    if (selAct && hasProgress) {
      if (selRide) {
        logic.s({ rideDone: Object.assign({}, st.rideDone, { [idOf(selAct)]: false }) });
        logic.save(() => db.setRideDone(idOf(selAct), false));
      } else {
        logic.s({ done: Object.assign({}, st.done, { [listKey]: [] }) });
        logic.saveTicks(listKey, [], false, {});
      }
    }
    // From the Day view it opens the session; on the session's own page it stays there.
    if (st.screen !== 'detail') goDetail();
  };
  const timedAMinute = !!timerState && timerElapsedSec >= 60;
  const restartWorkout = () => (hasProgress || timedAMinute ? logic.s({ restartPrompt: true }) : doRestart());
  // Finishing: stops the clock and records what the session actually took — a ride's distance, time and climb, a
  // lifting session's time — pre-filled from the timer (or the plan), so it's usually one tap. A ride is marked
  // complete here too; a lifting session is complete once every exercise is ticked, as before.
  const finished = !!selAct && actualMinutes(selAct) > 0;
  // What a ride is called in what the screen says: a run (or walk) or a ride.
  const rideWordOf = (r: { run?: boolean } | null | undefined) => (r && r.run ? 'run' : 'ride');
  const selRideWord = rideWordOf(selRide);
  const plannedRideMin = selRide ? toMinutes(selRide.hrs, selRide.mins) : 0;
  const openFinish = () => {
    if (!selAct) return;
    // The timer's reading, unless the session already has a recorded time and the timer only ran a few seconds (a
    // stray tap on Start, say): that mustn't overwrite what was recorded.
    const recorded = actualMinutes(selAct);
    const useTimer = !!timerState && (timerElapsedSec >= 60 || !recorded);
    const fromTimer = useTimer ? Math.max(1, Math.round(timerElapsedSec / 60)) : 0;
    const mins = fromTimer || recorded || plannedRideMin;
    const a: Partial<Entry['actual']> = selAct.actual || {};
    const gps = selRide ? (st.moonwalk || {})[idOf(selAct)] : null;
    if (timerRunning) pauseTimer();
    logic.s({
      finish: {
        wasRunning: timerRunning,
        correcting: !fromTimer && recorded > 0,
        ride: !!selRide,
        hrs: mins >= 60 ? String(Math.floor(mins / 60)) : '',
        mins: mins ? String(mins % 60) : '',
        // Tracked by GPS (Moonwalk): how far it measured, unless a distance was already recorded.
        dist: a.dist || (gps && gps.miles >= 0.05 ? milesText(gps.miles) : '') || (selRide && selRide.dist) || '',
        elev: a.elev || (selRide && selRide.elev) || '',
        fromTimer: !!fromTimer,
        editTime: false,
      },
    });
  };
  const fin = st.finish || null;
  const finMinutes = fin ? toMinutes(fin.hrs, fin.mins) : 0;
  const patchFinish = (patch) => logic.s({ finish: Object.assign({}, fin, patch) });
  // What was done, for the Finish sheet and the celebration after it: facts only, never what to do next time.
  const recap = (() => {
    if (!fin || fin.correcting || !selAct) return null;
    const id = idOf(selAct);
    if (fin.ride) {
      const stats = [{ value: minText(finMinutes) || '—', label: 'Time' }];
      if (parseFloat(fin.dist) > 0) stats.push({ value: fin.dist + ' mi', label: 'Distance' });
      if (parseFloat(fin.elev) > 0) stats.push({ value: fin.elev + ' ft', label: 'Climb' });
      const line = [parseFloat(fin.dist) > 0 ? fin.dist + ' mi' : '', minText(finMinutes)].filter(Boolean).join(' in ');
      return { stats, best: '', bests: [] as { name: string; value: string }[], line: line ? line.charAt(0).toUpperCase() + line.slice(1) + '.' : '' };
    }
    const setsDone = Object.values((st.setsDone || {})[id] || {}).reduce((n: number, c) => n + (Number(c) || 0), 0);
    const logged = (st.setLog || {})[id] || {};
    const lifted = Math.round(
      Object.values(logged).reduce((sum: number, sets) => sum + (sets || []).reduce((t, x) => t + (x.w != null && x.r != null ? x.w * x.r : 0), 0), 0),
    );
    // Every new best in it (heavier, more reps, or more bodyweight reps than any session before this one), in the
    // workout's order. A first time isn't one, so it isn't said for everything. See session/bests.ts.
    const found = bestsIn(logged, ctx.setsExcept(id));
    const bests = selList
      .map((e) => e.name)
      .concat(Object.keys(found).filter((n) => !selList.some((e) => e.name === n)))
      .filter((n) => found[n])
      .map((name) => ({ name, value: bestValue(found[name]) }));
    const best = bests[0];
    const count = setsDone > 0 ? plural(setsDone, 'set') : plural(doneCount, 'exercise');
    const stats = [
      { value: minText(finMinutes) || '—', label: 'Time' },
      setsDone > 0 ? { value: String(setsDone), label: 'Sets' } : { value: doneCount + ' of ' + selList.length, label: 'Exercises' },
    ];
    if (lifted > 0) stats.push({ value: lifted.toLocaleString('en-US') + ' lb', label: 'Lifted' });
    return {
      stats,
      best: bests.length > 1 ? bests.length + ' new bests' : best ? 'New best' : '',
      bests,
      line:
        count +
        (finMinutes > 0 ? ' in ' + minText(finMinutes) : '') +
        (bests.length > 1 ? ', ' + bests.length + ' new bests' : best ? ', a new best on ' + best.name : '') +
        '.',
    };
  })();
  const saveFinish = () => {
    if (!fin || !selAct || finMinutes <= 0) return;
    const id = idOf(selAct);
    const line = recap ? recap.line : '';
    // The dialog and the clock stay until the time is saved: if it doesn't go through, the clock is still there to
    // finish from again. Read from the state as it is when the save lands, which may have moved on since.
    logic.saveOnce(
      'finish',
      async () => {
        // The finish waits on this device until they're saved, so a workout finished with no signal
        // is finished all the same, and saved when the connection is back (see PlannerLogic.flushWaiting).
        logic.queueWaiting(id, {
          finish: { ride: fin.ride, minutes: finMinutes, dist: fin.dist, elev: fin.elev },
        });
        await logic.flushWaiting();
        // A Run/Walk or Cycling session tracked by Moonwalk opens its pouch. If that doesn't save, the session is still
        // finished, and its card offers to open the pouch again.
        return fin.ride ? openPouch(logic, id, !!ctx.bossFight).catch(() => null) : null;
      },
      (pouch: any) => {
        const now = logic.state;
        const timers = Object.assign({}, now.workoutTimer);
        delete timers[timerKey];
        // Finished (not a time corrected), still on the session's page: straight to writing about it, or to the
        // celebration if it's already written about. See chronicle/afterFinish.ts.
        const next = afterFinish({ id, line, correcting: fin.correcting, onPage: now.screen === 'detail' && now.entryId === id, hasEntry: !!DIARY[id] });
        const celebrate = !!next;
        if (next) logic.nav(next);
        // A ride comes back from the reload marked done, so it isn't set here.
        return { finish: null, workoutTimer: timers, ...(fin.didIt ? { tickUndo: null } : {}), ...(pouch ? { pouch, moonwalk: dropTrack(logic, id) } : {}), ...(now.rest && now.rest.id === id ? { rest: null } : {}), ...(now.hold && now.hold.id === id ? { hold: null } : {}), ...(celebrate ? {} : noticePatch(
          fin.correcting ? 'Time changed to ' + minText(finMinutes) + '.' : minText(finMinutes) + ' recorded.',
          'detail',
        )) };
      },
    );
  };
  // A stat next to its plan, once the ride is done and what was ridden differs from it.
  const vsPlan = (actual, planned, unit) =>
    actual && planned && actual !== planned ? 'Planned ' + planned + unit : '';
  const rideStatsFor = (av: Entry, done: boolean) => {
    const r = av.ride;
    const a = done && av.actual ? av.actual : null;
    const took = a ? actualMinutes(av) : 0;
    return [
      { label: 'Distance', value: distOf(av) ? distOf(av) + ' mi' : '—', note: a ? vsPlan(a.dist, r.dist, ' mi') : '' },
      // Like the others, only when what it took differs from the plan.
      {
        label: 'Duration',
        value: timeOf(av) || '—',
        note: took && took !== toMinutes(r.hrs, r.mins) ? 'Planned ' + av.time : '',
      },
      {
        label: 'Elevation',
        value: (a && a.elev) || r.elev ? ((a && a.elev) || r.elev) + ' ft' : '—',
        note: a ? vsPlan(a.elev, r.elev, ' ft') : '',
      },
      { label: 'Effort', value: r.zone || DEFAULT_ZONE, note: '' },
    ];
  };
  // A ride's plan in a line. Folded to a row, its figures: "14 mi · 1 h · 600 ft" (the effort shows once it's open, so
  // the row stays one line on a narrow phone). Open, the effort is under its name and the figures on a line of their
  // own: "14 mi · 1 h · 600 ft climb".
  const rideLine = (av: Entry) => {
    const r = av.ride;
    return [r.dist ? r.dist + ' mi' : '', av.time, r.elev ? r.elev + ' ft' : ''].filter(Boolean).join(' · ');
  };
  const rideFigures = (av: Entry) => {
    const r = av.ride;
    return [r.dist ? r.dist + ' mi' : '', av.time, r.elev ? r.elev + ' ft climb' : ''].filter(Boolean).join(' · ');
  };
  // Day view shows a card for every workout on the day. A card's buttons pick its session first, then do what
  // the same button does for the session on screen, so the detail, timer and diary all follow that session.
  const exerciseRow = (e, doneNames, logged?: LoggedSet[], before?: Record<string, LoggedSet[]>) => ({
    exName: e.name,
    // With sets logged, what they were after the plan: "3 × 8 · 40 lb · did 40 × 8, 35 × 8".
    exDetail: [exLine(e), doneLine(logged)].filter(Boolean).join(' · '),
    // "· ✦ New best" after it, when one of those sets beat every session before this one.
    exBest: before && bestIn(logged, before[e.name]) ? 'New best' : '',
    exDone: doneNames.includes(e.name),
    isH: e.i === 'h',
    isV: e.i === 'v',
    isD: e.i === 'd',
    // Any other workout icon (the lotus flower, the lunge), drawn as it is.
    otherIcon: e.i && !['h', 'v', 'd'].includes(e.i) ? e.i : null,
  });
  // Where a session on the day stands: its exercises and ticks, and whether it's done or under way.
  const progressOf = (av: Entry) => {
    const id = idOf(av);
    const list = instList(av.exKey, id).map((e) => Object.assign({}, e, (st.fields || {})[id + '|' + e.name] || {}));
    const doneNames = (st.done || {})[id] || [];
    const doneN = list.filter((e) => doneNames.includes(e.name)).length;
    const ride = av.ride || null;
    const rideIsDone = !!(st.rideDone || {})[id];
    // Finished with Finish counts as done here too, even with an exercise left unticked.
    const complete = ride ? rideIsDone : (list.length > 0 && doneN === list.length) || actualMinutes(av) > 0;
    const timer = (st.workoutTimer || {})[id] || null;
    return { id, list, doneNames, doneN, ride, rideIsDone, complete, timer, started: !!timer || doneN > 0 };
  };
  // One card on the day is open, with its exercises and buttons; the rest are rows that open when tapped. The one tapped
  // open last, else the one under way, else the first not done yet. With everything done, none is. A day with one
  // workout always has it open.
  const dayKey = mi * 100 + selDay;
  const dayProgress = dayEntries.map(progressOf);
  const openId =
    dayEntries.length === 1
      ? idOf(dayEntries[0])
      : st.dayOpen && st.dayOpen.day === dayKey && dayProgress.some((p) => p.id === st.dayOpen.id)
        ? st.dayOpen.id
        : (dayProgress.find((p) => p.started && !p.complete) || dayProgress.find((p) => !p.complete) || { id: null }).id;
  const dayCards = dayEntries.map((av, ix) => {
    const { id, list, doneNames, doneN, ride, rideIsDone, complete, timer } = dayProgress[ix];
    const run = (action) => () => {
      logic.s({ entryId: id });
      logic.renderVals()[action]();
    };
    const logged = !!DIARY[id];
    const timed = !!timer;
    const timerSec = timer
      ? timer.elapsed + (timer.runningSince ? Math.floor((Date.now() - timer.runningSince) / 1000) : 0)
      : 0;
    // Under way, the exercise being done says which set is next: one already started, else the first still to do.
    const setsOf = (st.setsDone || {})[id] || {};
    const left = list.filter((e) => !doneNames.includes(e.name));
    const now = !complete && (timer || doneN > 0) ? left.find((e) => (setsOf[e.name] || 0) > 0) || left[0] : null;
    // Under way, the ones still to do come first and the done ones drop to the bottom, so the next is on top.
    const ordered = now ? [...left, ...list.filter((e) => doneNames.includes(e.name))] : list;
    const rows = ordered.map((e) => ({
      ...exerciseRow(e, doneNames, ((st.setLog || {})[id] || {})[e.name], ctx.setsExcept(id)),
      setNow: now && e.name === now.name && setsIn(e) > 1 ? 'Set ' + Math.min(setsIn(e), (setsOf[e.name] || 0) + 1) + ' of ' + setsIn(e) : '',
    }));
    // Paused with the clock, a rest or timed set leaves the line saying "Paused", as the clock does.
    const resting = !!(st.rest && st.rest.id === id && !st.rest.pausedAt && st.rest.endsAt > Date.now());
    const holding = !!(st.hold && st.hold.id === id && !st.hold.pausedAt && st.hold.endsAt > Date.now());
    const expanded = !!(st.moreIds || {})[id];
    const open = id === openId;
    return {
      key: id,
      isOpen: open,
      // Under way (the clock going or something ticked, and not done yet): the line under the name is pink with a dot
      // that pulses while the clock runs or a rest counts down, and grey with a still dot while paused.
      live: complete ? '' : resting ? 'resting' : timer ? (timer.runningSince ? 'running' : 'paused') : doneN > 0 ? 'paused' : '',
      // Open, a ride still to do says its effort under its name, its figures below (see ridePlan).
      // A workout not started yet says only its time: its exercises are listed below.
      openMeta: ride && !rideIsDone && !timer ? ride.zone || DEFAULT_ZONE : !ride && !complete && !timer && doneN === 0 ? av.time : '',
      // Folded: the whole row opens it (and folds the one that was open). The row goes away, so focus moves to the
      // opened card's name, where a keyboard would carry on from.
      expand: () => {
        logic.s({ dayOpen: { day: dayKey, id } });
        requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-day-card="' + id + '"] [data-day-name]')?.focus());
      },
      expandLabel: 'Show ' + nameOf(av.name),
      dot: (complete ? 'done' : timer || doneN > 0 ? 'partly' : isPastDay ? 'missed' : 'planned') as DayStatus,
      // Its day gone by: started is "Partly done", not "Under way" (calendar rule 4).
      past: isPastDay,
      name: nameOf(av.name),
      warmup: !!av.warmup,
      stretch: !!av.stretch,
      yoga: !!av.yoga,
      // Put there by a program: its name, above the session's.
      programName: av.program ? av.program.name : '',
      // Where in the program the day falls: "Base, week 4 of 4".
      programPlace: av.program ? programPlace(av.program) : '',
      // The program's heading above its sessions opens the program.
      programOpen:
        av.program && av.program.programId
          ? () => logic.nav({ screen: 'program', programId: av.program.programId, programOpenBlocks: {}, programStart: null, programShareOpen: false })
          : null,
      // Open, what kind of workout it is, named as "What kind of workout?" names it: "Warm-up · Stretching".
      typeLabel: typeLabelOf({ ...av, ride }),
      meta: complete
        ? 'Completed · ' + (ride && distOf(av) ? distOf(av) + ' mi · ' : '') + ctx.doneTimeOf(av)
        : resting
          ? 'Resting ' + formatElapsed(Math.ceil((st.rest.endsAt - Date.now()) / 1000)) + (timer ? ' · ' + formatElapsed(timerSec) + ' total' : '')
          : holding
          ? st.hold.name + (st.hold.startsAt && st.hold.startsAt > Date.now() ? ' · Get ready' : ' ' + formatElapsed(Math.min(st.hold.total, Math.ceil((st.hold.endsAt - Date.now()) / 1000)))) + (timer ? ' · ' + formatElapsed(timerSec) + ' total' : '')
          : timer
          ? (timer.runningSince ? 'In progress · ' : 'Paused · ') + formatElapsed(timerSec)
          : ride
          ? rideLine(av)
          : doneN > 0
            ? doneN + ' of ' + list.length + ' done · ' + av.time
            : plural(list.length, 'exercise') + ' · ' + av.time,
      icoSvg: iconSvg(
        (st.icons || {})[id] || av.icon || typeIcon(ride),
        (st.iconColors || {})[id] || av.iconColor || undefined,
      ),
      open: run('goDetail'),
      isLift: !ride,
      isRide: !!ride,
      // The bar shows once something's ticked: before that it would only count the list below it.
      showProg: !ride && doneN > 0,
      progLabel: doneN + '/' + list.length,
      progPct: list.length ? Math.round((doneN / list.length) * 100) : 0,
      // A ride done is set against its plan, figure by figure. One still to do says its plan once: its effort under its
      // name (or the clock, while it's being timed) and its figures on the line below.
      rideStats: ride && rideIsDone ? rideStatsFor(av, rideIsDone) : [],
      ridePlan: ride && !rideIsDone ? rideFigures(av) : '',
      // Folded to three only when that hides two or more: a "+ 1 more" takes the room of the row it hides.
      preview: expanded || rows.length <= 4 ? rows : rows.slice(0, 3),
      hasMore: rows.length > 4,
      moreLabel: expanded ? 'Show less' : '+ ' + (rows.length - 3) + ' more',
      moreOpen: expanded,
      toggleMore: () => logic.s({ moreIds: Object.assign({}, st.moreIds, { [id]: !expanded }) }),
      // Logged: read it. Every exercise ticked but not logged yet: log it. Started (clock or ticks): carry on, or
      // start over. Otherwise: start.
      // A day gone by isn't timed now: its session just opens, to tick off or mark done.
      ctaTwoButtons: !logged && !complete && !isFutureDay && (timed || (doneN > 0 && !isPastDay)),
      ctaLabel: logged
        ? 'View Chronicle entry'
        : complete
          ? 'Write about it'
          : isPastDay || isFutureDay
              ? ride ? 'Open ' + rideWordOf(ride) : 'Open workout'
              : ride ? 'Start ' + rideWordOf(ride) : 'Start workout',
      cta: run(logged || complete ? 'goDiary' : isPastDay || isFutureDay ? 'goDetail' : 'startWorkout'),
      // A day ahead opens its session; moving it to today is the smaller choice under that.
      // Missed (a day gone by, nothing done or timed) too: done today instead, the more common case.
      doToday: !logged && !complete && (isFutureDay || (isPastDay && !timer && doneN === 0)) ? () => doToday(av) : null,
      // With the clock going it carries on; with only ticks, the clock starts from zero and the ticks stay.
      restartLabel: 'Start over',
      // Paused, carrying on starts the clock again, so it says so.
      continueLabel: timed ? (timer.runningSince ? 'Continue' : 'Resume') : 'Keep going',
      restart: run('restartWorkout'),
      continue: run('continueWorkout'),
    };
  });
  // The next set's weight and reps on the progress card: what it'll be logged as, with the pencil; tapped, the
  // exercise's sheet, which changes every set still to do (rule 28).
  const setLogVals = (sets: ReturnType<typeof setsFor>, e: Exercise, n: { set: number; of: number }) => {
    const start = sets.startOf(listKey, e);
    const time = timeIn(e);
    if (!time && start.w == null && start.r == null) return null;
    const d = sets.draftOf(listKey, e.name);
    const plan = planSet(e);
    const typed = d ? typedSet(start, d.w, d.r) : start;
    const step = weightStep(e);
    const label = time ? time + ' sec' : setLabel(start);
    // Sets, rest and time as they'd be saved (never fewer sets than are done).
    const nums = d ? sheetNumbers(e, n.set - 1, d) : null;
    const field = (key: 'sets' | 'rest' | 't', less: string, more: string) =>
      d
        ? {
            value: d[key] || '',
            onChange: (ev: { target: { value: string } }) => sets.typeMore(key, ev.target.value),
            less: () => sets.stepMore(e, key, -1),
            more: () => sets.stepMore(e, key, 1),
            lessAria: less,
            moreAria: more,
          }
        : null;
    const later = d ? sets.laterOf(listKey, e) : { count: 0, last: null };
    const other = d ? sets.otherSideOf(listKey, e) : null;
    return {
      chip: label,
      chipAria: 'Change ' + splitSide(e.name).base + ': ' + label,
      open: () => sets.openDraft(listKey, e),
      sheet: d
        ? {
            sub: stillToDo(n.set, nums ? Math.max(n.set, nums.sets) : n.of),
            time: time ? field('t', '5 seconds less', '5 seconds more') : null,
            weight:
              !time && start.w != null
                ? {
                    value: d.w,
                    onChange: (ev: { target: { value: string } }) => sets.typeDraft('w', ev.target.value),
                    less: () => sets.stepDraft(e, 'w', -1),
                    more: () => sets.stepDraft(e, 'w', 1),
                    lessAria: step + ' lb lighter',
                    moreAria: step + ' lb heavier',
                  }
                : null,
            reps:
              !time && start.r != null
                ? {
                    value: d.r,
                    onChange: (ev: { target: { value: string } }) => sets.typeDraft('r', ev.target.value),
                    less: () => sets.stepDraft(e, 'r', -1),
                    more: () => sets.stepDraft(e, 'r', 1),
                    lessAria: 'One rep fewer',
                    moreAria: 'One rep more',
                  }
                : null,
            // "Sets and rest" folded to one line until opened.
            more: {
              open: !!d.more,
              toggle: () => sets.flagDraft('more', !d.more),
              line: setsRestLine(nums ? nums.sets : n.of, nums ? nums.rest : 0),
              sets: field('sets', 'One set fewer', 'One set more'),
              rest: field('rest', '15 seconds less rest', '15 seconds more rest'),
            },
            // Far off the plan, likely a typo: said before Save, which still works if it's right.
            check: !time && offPlan(typed, plan) ? offPlan(typed, plan) + ' Check it’s right before you save.' : '',
            // Done one side at a time, while the other side still has sets to do.
            both: other
              ? {
                  on: d.both !== false,
                  set: (on: boolean) => sets.flagDraft('both', on),
                  description: (splitSide(other.name).side || 'The other side') + ' takes these numbers too.',
                }
              : null,
            // In a program, its later workouts can take the change as well (off each time the sheet opens).
            later: later.count && !time
              ? {
                  on: !!d.later,
                  set: (on: boolean) => sets.flagDraft('later', on),
                  description:
                    splitSide(e.name).base + ' in ' + plural(later.count, 'later workout') +
                    (later.last ? ', through ' + monDay(new Date(later.last + 'T00:00')) : '') + '.',
                }
              : null,
            save: sets.saveNext,
            cancel: () => logic.s({ setDraft: null, pastDraft: null }),
          }
        : null,
    };
  };
  // Today's done sets of an exercise, opened to fix what was logged: a weight and reps row for each (rule 30).
  const fixRows = (sets: ReturnType<typeof setsFor>, e: Exercise, pd: { sets: { w: string; r: string }[] }) => {
    const logged = sets.logOf(listKey, e.name);
    const field = (i: number, key: 'w' | 'r', value: string) => ({
      value,
      onChange: (text: string) => sets.typePast(i, key, text),
      less: () => sets.stepPast(e, i, key, -1),
      more: () => sets.stepPast(e, i, key, 1),
      label: 'Set ' + (i + 1) + (key === 'w' ? ' weight in pounds' : ' reps'),
      lessAria: key === 'w' ? weightStep(e) + ' lb lighter' : 'One rep fewer',
      moreAria: key === 'w' ? weightStep(e) + ' lb heavier' : 'One rep more',
    });
    return pd.sets.map((x, i) => ({
      label: 'Set ' + (i + 1),
      weight: logged[i] && logged[i].w != null ? field(i, 'w', x.w) : null,
      reps: logged[i] && logged[i].r != null ? field(i, 'r', x.r) : null,
    }));
  };
  const fixDraft = (name: string) => {
    const pd = st.pastDraft;
    return pd && pd.fix && pd.id === listKey && pd.name === name ? pd : null;
  };
  // The sheet of the exercise opened from its pencil, on the set card or in the list (rules 28 and 30): its sets still
  // to do, and for one already started, "Fix sets already done".
  const exSheet = (() => {
    const d = st.setDraft;
    if (st.screen !== 'detail' || !selAct || !d || d.set != null || d.id !== listKey) return null;
    const sets = setsFor(ctx);
    const e = sets.exercisesOf(selAct).find((x) => x.name === d.name);
    if (!e) return null;
    const of = setsIn(e);
    const v = setLogVals(sets, e, { set: Math.min(of, sets.setsDoneOf(listKey, e.name) + 1), of });
    if (!v || !v.sheet) return null;
    const logged = timeIn(e) ? [] : sets.logOf(listKey, e.name);
    const pd = fixDraft(e.name);
    return {
      ...v.sheet,
      name: e.name,
      lastTime: lastTimeLine(logic.model.entries, st.setLog, listKey, e.name, isoOf(new Date())),
      fix: logged.length
        ? {
            label: 'Fix sets already done (' + logged.length + ')',
            open: !!pd,
            toggle: () => (pd ? logic.s({ pastDraft: null }) : sets.openLogFix(listKey, e)),
            rows: pd ? fixRows(sets, e, pd) : [],
          }
        : null,
    };
  })();
  // A finished exercise's done sets, opened from its pencil in the list: "Save sets" fixes only what was logged.
  const logSheet = (() => {
    const pd = st.pastDraft;
    if (st.screen !== 'detail' || !selAct || !pd || !pd.fix || pd.id !== listKey || st.setDraft) return null;
    const sets = setsFor(ctx);
    const e = sets.exercisesOf(selAct).find((x) => x.name === pd.name);
    if (!e) return null;
    return { name: e.name, sub: 'Fixes what you logged. The plan stays as it is.', rows: fixRows(sets, e, pd), save: sets.saveLogFix, cancel: sets.cancelPast };
  })();
  // The set up next, on today's session page, for the progress card: the exercise the rows' sets are counting, and
  // "Done set" for it until the workout is finished. A timed set has "Start set" instead, which counts its time down;
  // it's done when the time is up. Before the clock is started, either one starts it too, so a session opened without
  // Start still logs its sets. Paused, "Resume" takes their place, and the next tap is "Done set" again.
  const setNow = (() => {
    if (st.screen !== 'detail' || selRide || isCycleView || mi * 100 + selDay !== TK || !selAct || doneSel) return null;
    const sets = setsFor(ctx);
    const swapper = swapFor(ctx);
    const n = sets.nextSet(listKey);
    if (!n) return null;
    const time = timeIn(n.e);
    // Going, or not started yet: sets can be done (and the first one starts the clock).
    const going = !finished && (timerRunning || !timerState);
    return {
      name: n.e.name,
      // A timed set's time is on the pencil chip while the workout is going.
      label: (n.of > 1 ? 'Set ' + n.set + ' of ' + n.of : 'One set') + (time && !going ? ' · ' + time + ' sec' : ''),
      pips: Array.from({ length: n.of }, (_, i) => i < n.set - 1),
      // The sets logged for it in the latest session before this one: "Last time, Nov 28: 45 × 8, 45 × 8, 40 × 6".
      lastTime: lastTimeLine(logic.model.entries, st.setLog, listKey, n.e.name, isoOf(new Date())),
      // Tapped, "Last time" opens the exercise's page with its History (the live bar comes back here).
      openHistory: (() => {
        const xid = exerciseIdOf(logic.model, ctx.EX, n.e.name);
        return xid ? () => logic.nav({ screen: 'exercise', exerciseId: xid, historyAll: false }) : null;
      })(),
      onDone: going && !time ? () => sets.completeSet(listKey, n.e.name) : undefined,
      onStart: going && time ? () => sets.startSet(listKey, n.e.name) : undefined,
      startAria: 'Start: ' + n.e.name + (n.of > 1 ? ', set ' + n.set + ' of ' + n.of : '') + ', ' + time + ' seconds',
      // Paused: "Resume" where "Done set" was, starting the clock again.
      onResume: !!timerState && !timerRunning && !finished ? resumeTimer : undefined,
      doneAria: 'Done: ' + n.e.name + (n.of > 1 ? ', set ' + n.set + ' of ' + n.of : ''),
      // While the workout is going, what the set will be logged as ("40 lb × 8"), to tap and change before "Done set":
      // its weight and reps open in place, each with − and + and a box to type in.
      log: going ? setLogVals(sets, n.e, n) : null,
      // Its machine taken: swap it for another, for today.
      swap: swapper.canSwap(n.e.name) ? () => swapper.open(n.e.name) : undefined,
      swapAria: 'Swap ' + splitSide(n.e.name).base + ' for another exercise',
    };
  })();
  return {
    setNow,
    exSheet,
    logSheet,
    // A whole exercise just ticked off or unticked here: what happened to its sets, with "Undo".
    tickUndoNote: st.tickUndo && st.tickUndo.key === listKey && st.screen === 'detail' ? st.tickUndo.text : '',
    undoTick: () => setsFor(ctx).undoTick(),
    dismissTickUndo: () => logic.s({ tickUndo: null }),
    backToDay: () => askThenGo(() => logic.back()),
    goDetail,
    timerLabel: formatElapsed(timerElapsedSec),
    timerButtonLabel: !timerState ? 'Start' : timerRunning ? 'Pause' : 'Resume',
    timerButtonAction: !timerState ? startTimer : timerRunning ? pauseTimer : resumeTimer,
    // A workout that's already done or finished, and isn't being timed, doesn't need a "Start" — that's for
    // something you're about to do. But once a clock exists for it, keep showing it, with Finish beside it.
    // Not on a day gone by: a timer started now would time today, not that day.
    showTimer: !isFutureDay && (!!timerState || (!doneSel && !finished && !isPastDay)),
    // While a workout is under way (clock going or paused), its card sits right under the date line, and the program
    // link, chips and needs line move below the exercises.
    liveLayout: !isFutureDay && !!timerState && !finished,
    isFuture: isFutureDay && !!selAct && !doneSel,
    // A day gone by with nothing done: missed, and it can be done today instead.
    isMissed: isPastDay && !!selAct && !doneSel && !hasProgress && !finished,
    missedNote: 'Not done yet · planned for ' + DOWFULL[selDate.getDay()] + ', ' + monDay(selDate) + '.',
    // The session's day on its own line under the title: "Saturday, Dec 5", with "Today" or how far off it is.
    sessionDay: (() => {
      const away = Math.round((new Date(Y, mi, selDay).getTime() - new Date(Y, TODAY_M, TODAY_D).getTime()) / 86400000);
      const label = DOWFULL[selDate.getDay()] + ', ' + monDay(selDate) + (Math.floor(mi / 12) ? ', ' + selDate.getFullYear() : '');
      const rel =
        away === 0 ? 'Today'
          : away === 1 ? 'Tomorrow'
            : away === -1 ? 'Yesterday'
              : Math.abs(away) <= 6 ? (away > 0 ? 'In ' + away + ' days' : -away + ' days ago')
                : '';
      // A lifting workout in a lighter week says so, and when the plan comes back.
      const lw = selAct && typeLabelOf(selAct) === 'Lifting' ? lighterOn(isoOf(selDate)) : null;
      const lighter = lw ? 'Lighter week · back to plan ' + shortDayOf(isoAdd(lw.to, 1), true) : '';
      return { label, rel, lighter, aria: longDay(selDate) + (Math.floor(mi / 12) ? ', ' + selDate.getFullYear() : '') + (rel ? ', ' + rel.toLowerCase() : '') };
    })(),
    // What kind of workout it is, above its name: "Lifting", "Warm-up · Stretching".
    eTypeLabel: selAct ? typeLabelOf(selAct) : '',
    doItToday: () => doToday(selAct),
    // A missed workout that was done after all: every set logged as planned, then the Finish sheet, its time the
    // workout's planned length. Cancel there takes the sets back off.
    didIt: () => {
      if (!selAct) return;
      setsFor(ctx).completeEvery(idOf(selAct));
      openFinish();
      const f = logic.state.finish;
      if (!f) return;
      // "~45 min", "1 h 15 min".
      const time = String(selAct.time || '');
      const h = time.match(/(\d+)\s*h/);
      const mm = time.match(/(\d+)\s*min/);
      const planned = selRide ? 0 : (h ? Number(h[1]) * 60 : 0) + (mm ? Number(mm[1]) : 0);
      logic.s({
        finish: {
          ...f,
          didIt: !selRide,
          ...(planned > 0 && !f.hrs && !f.mins
            ? { hrs: planned >= 60 ? String(Math.floor(planned / 60)) : '', mins: String(planned % 60), planned: true }
            : {}),
        },
      });
    },
    canFinish: !!timerState && !!selAct,
    openFinish,
    finishOpen: !!fin,
    finishTitle: fin && fin.correcting ? 'Change your time' : 'Workout done',
    // Correcting a recorded time is a plain edit: Cancel and Save. Finishing is "Keep going" and Save.
    finishCancelLabel: fin && (fin.correcting || fin.didIt) ? 'Cancel' : 'Keep going',
    finishSaveLabel: 'Save',
    // Finishing (not correcting) is the Finish sheet: the recap, the time in a line, and how it felt.
    finishSheet: !!fin && !fin.correcting,
    finishStats: recap ? recap.stats : [],
    finishBest: recap ? recap.best : '',
    /** Each new best under it: "Bench Press", "50 lb × 8". */
    finishBests: recap ? recap.bests : [],
    // The time as one line until it's opened to change; a ride's always open, with its distance and climb.
    finishEditTime: !!fin && (fin.correcting || fin.ride || !!fin.editTime || finMinutes <= 0),
    finishTimeLine: fin && finMinutes > 0 ? 'Took ' + minText(finMinutes) + (fin.planned ? ' (planned)' : '') : '',
    openFinishTime: () => patchFinish({ editTime: true }),
    finishIsRide: !!(fin && fin.ride),
    // A lift finished with exercises left unticked is done only because of Finish, so Finish can be undone here (a
    // ride has its own "Ride completed" switch; a lift with everything ticked is undone by unticking).
    canUnfinish: !!(fin && fin.correcting && !fin.ride) && doneCount < selList.length,
    unfinish: () => {
      logic.s({
        finish: null,
        confirm: {
          kind: 'unfinish',
          id: idOf(selAct),
          title: 'Mark this workout not done?',
          body: 'The time you recorded is cleared. The exercises you ticked stay ticked.',
          label: 'Mark not done',
        },
      });
    },
    // On the Finish sheet, only what needs saying: a ride's figures come from its plan, and exercises left unticked
    // stay that way. The time's own line says where it came from.
    finishNote: !fin
      ? ''
      : fin.correcting
        ? 'Change what you recorded.'
        : ((fin.ride && !fin.fromTimer ? 'Filled in from your plan. Change anything that went differently.' : '') +
          (!fin.ride && selList.length > doneCount
            ? ' ' + plural(selList.length - doneCount, 'exercise') + (selList.length - doneCount === 1 ? " isn't" : " aren't") + ' ticked off. They’ll stay that way.'
            : '')).trim(),
    finishHrs: fin ? fin.hrs : '',
    finishMins: fin ? fin.mins : '',
    finishDist: fin ? fin.dist : '',
    finishElev: fin ? fin.elev : '',
    setFinishHrs: (e) => patchFinish({ hrs: digitsOnly(e.target.value).slice(0, 2) }),
    setFinishMins: (e) => {
      const v = digitsOnly(e.target.value).slice(0, 2);
      patchFinish({ mins: v });
    },
    rollFinishMins: () => {
      const r = fin && rollMinutes(fin.hrs, fin.mins);
      if (r) patchFinish(r);
    },
    setFinishDist: (e) => patchFinish({ dist: numericOnly(e.target.value) }),
    setFinishElev: (e) => patchFinish({ elev: digitsOnly(e.target.value).slice(0, 6) }),
    canSaveFinish: finMinutes > 0 && !logic.busy('finish'),
    // "Keep going": the clock carries on where it was, running if it was running.
    cancelFinish: () => {
      const wasRunning = !!(fin && fin.wasRunning);
      logic.s({ finish: null });
      // "I did it", then Cancel: the sets it logged come back off.
      if (fin && fin.didIt) return setsFor(ctx).undoTick();
      if (wasRunning && timerState && !timerState.runningSince) resumeTimer();
    },
    // "Took 35 min" on a finished session: tap to correct it.
    editTook: finished ? openFinish : undefined,
    saveFinish,
    // For the browser's Back, which asks the same way.
    timerRunningHere: st.screen === 'detail' && !!timerRunning,
    pauseClockHere: () => logic.s(pausedClock(ctx)),
    pausePromptOpen: !!st.pausePrompt,
    keepGoing: () => logic.s({ pausePrompt: null }),
    // Leaving with the clock still going: it keeps counting (it's kept by the wall clock), and the day card shows it.
    leaveRunning: () => {
      const pending = st.pausePrompt;
      logic.s({ pausePrompt: null });
      if (pending && pending.proceed) pending.proceed();
    },
    confirmPause: () => {
      const pending = st.pausePrompt;
      logic.s(Object.assign({ pausePrompt: null }, timerRunning ? pausedClock(ctx) : {}));
      if (pending && pending.proceed) pending.proceed();
    },
    // During today's workout, Edit starts from today's numbers (changed in the sheet, or carried on from the sets
    // done), as changes, so Save asks how far they go (live-workout spec, rule 28).
    goEdit: () => {
      const fields: Record<string, Record<string, string>> = {};
      if (selAct && !selRide && mi * 100 + selDay === TK && timerState && !finished) {
        const sets = setsFor(ctx);
        const plain = sets.exercisesOf(selAct, false);
        sets.exercisesOf(selAct).forEach((e) => {
          const plan = plain.find((x) => x.name === e.name);
          if (!plan || ((st.done || {})[listKey] || []).indexOf(e.name) !== -1) return;
          const f = todayFields(plan, e, sets.startOf(listKey, e));
          if (Object.keys(f).length) fields[listKey + '|' + e.name] = f;
        });
      }
      logic.nav({
        screen: 'edit',
        editing: !!selAct,
        creating: false,
        editKey: mi + '-' + selDay,
        editId: selAct ? selAct.id : null,
      });
      if (Object.keys(fields).length) logic.s({ fields: Object.assign({}, logic.state.fields, fields) });
    },
    // A new workout always starts blank: nothing carried over from a draft that was left behind elsewhere.
    // From a day of the calendar the new workout goes on that day, and can be switched to saved-only.
    goNewWorkout: () =>
      logic.nav(
        newWorkoutPatch({ newFrom: 'calendar', schedule: true, arsenalPick: null }),
      ),
    // From the Spellbook it is only saved. It goes on the calendar when the person chooses to.
    goNewWorkoutFromArsenal: () =>
      logic.nav(
        newWorkoutPatch({ newFrom: 'arsenal', schedule: false, arsenalPick: null }),
      ),
    goDiary,
    showQuest: st.seg === 'Day' && !!actFor(selDay),
    dayCards,
    questTitle: finale ? 'Bring it home' : questSeed(selDay, mi).title,
    questNote: finale
      ? dayCleared
        ? '“' + finale + '” is complete. Every session of it is in you now.'
        : finaleMany
          ? 'The last sessions of “' + finale + '”. Finish them and the program is complete.'
          : 'The last session of “' + finale + '”. Finish it and the program is complete.'
      : dayCleared
        ? questSeed(selDay, mi).done
        : questSeed(selDay, mi).note,
    questDone: dayCleared,
    questOpen: !dayCleared,
    questEyebrow: dayCleared ? (finale ? 'Finale cleared' : 'Quest cleared') : finale ? 'Finale' : mi === TODAY_M && selDay === TODAY_D ? "Today's quest" : 'Quest',
    // Cleared: the quest's title is struck through and muted.
    questCleared: dayCleared,
    dayIsRide: !!selRide,
    dayIsLift: !selRide,
    // Marking a ride complete is finishing it: it asks what was ridden. Unmarking one asks first, since what was
    // recorded for it goes too, so the ride is back to its plan everywhere.
    toggleRideDone: () => {
      if (!rideDone) return openFinish();
      logic.s({
        confirm: {
          kind: 'unfinish',
          id: idOf(selAct),
          title: 'Mark this ' + selRideWord + ' not done?',
          body: actualMinutes(selAct) > 0 ? 'The distance and time you recorded for it will be cleared.' : 'It goes back to planned.',
          label: 'Mark not done',
        },
      });
    },
    rideDoneLabel: rideDone ? (selRide?.run ? 'Run completed' : 'Ride completed') : 'Mark ' + selRideWord + ' complete',
    rideDoneType: rideDone ? ('secondary' as const) : ('neutral' as const),
    rideIsDone: rideDone,
    rideDoneStroke: rideDone ? 'var(--color-surface)' : 'var(--color-outline)',
    dayIcoSvg: iconSvg(
      (st.icons || {})[listKey] || (srcAct && srcAct.icon) || typeIcon(selRide),
      (st.iconColors || {})[listKey] || (srcAct && srcAct.iconColor) || undefined,
    ),
    rideStats: !selRide || !selAct ? [] : rideStatsFor(selAct, rideDone),
    ctaLabel: hasEntry ? 'View Chronicle entry' : 'Write about it',
    // Every exercise done with the clock still going: finishing is the next step, as the card's one big button.
    finishNow: !!selAct && !selRide && !!timerState && !finished && selList.length > 0 && doneCount === selList.length ? openFinish : null,
    // Writing about it comes once it's finished (or a day gone by, or already written): in the card for a finished
    // workout, at the foot of the page otherwise.
    timerStarted: !!timerState,
    // Not done or started yet: its day is a chip that moves it to another, without opening the editor.
    moveDay: !!selAct && !finished && !timerState && !hasProgress
      ? (() => {
          const at = (st.sessionMove && st.sessionMove.date) || isoOf(selDate);
          const to = (() => {
            const [y, mo, d] = at.split('-').map(Number);
            return new Date(y, mo - 1, d);
          })();
          const same = at === isoOf(selDate);
          const twice = !same && logic.model.entries.some((x) => { const w = isoMonthDay(at, Y); return x.m === w.m && x.d === w.d && x.av.name === selAct.name; });
          return {
            label: shortDay(selDate),
            open: () => logic.s({ sessionMove: { date: isoOf(selDate) } }),
            isOpen: !!st.sessionMove,
            title: 'Move “' + nameOf(selAct.name) + '”',
            date: at,
            setDate: (e) => logic.s({ sessionMove: { date: e.target.value || isoOf(selDate) } }),
            note: same
              ? 'Pick the day it moves to.'
              : 'From ' + longDay(selDate) + ' to ' + longDay(to) + '.' +
                (twice ? ' It’s already on that day, so it would be there twice.' : '') +
                (selAct.program ? ' It stays part of ' + selAct.program.name + '.' : ''),
            canSave: !same && !logic.busy('move'),
            cancel: () => logic.s({ sessionMove: null }),
            save: () => {
              const w = isoMonthDay(at, Y);
              logic.saveOnce(
                'move',
                () =>
                  db.updateWorkout({
                    entryId: idOf(selAct),
                    workoutId: selAct.workoutId,
                    moveTo: at,
                    exercises: { update: [], removeIds: [], add: [] },
                    repeatDates: [],
                  }),
                {
                  sessionMove: null,
                  ...monthPatch(w.m),
                  day: w.d,
                  entryId: idOf(selAct),
                  ...noticePatch('“' + nameOf(selAct.name) + '” moved to ' + shortDay(to) + '.', 'detail'),
                },
              );
            },
          };
        })()
      : null,
    writeInCard: !!selAct && !selRide && finished && !isPastDay,
    showCta: !!selAct && (hasEntry || finished || isPastDay || (selRide ? rideDone : false)),
    startWorkout,
    restartWorkout,
    continueWorkout,
    // On the session's page, beside its clock: once there's something to start over (the clock started, something
    // ticked, or finished), today, and not yet written about in the Chronicle. Not while the clock is running, so it
    // can't be tapped by mistake mid-workout: pause, and it's there.
    canRestart:
      !!selAct && !isFutureDay && !isPastDay && !DIARY[idOf(selAct)] && !timerRunning && (!!timerState || hasProgress || finished),
    restartPromptOpen: !!st.restartPrompt,
    // What starting over loses, said before it's lost: the ticks (or the ride's done), and the time on the clock.
    restartPromptTitle: hasProgress ? 'Start this workout over?' : 'Start the timer over?',
    restartPromptBody:
      (!hasProgress
        ? 'This starts the timer again from 0:00.'
        : selRide
          ? 'This marks the ' + selRideWord + ' as not done and starts the timer again from 0:00.'
          : 'This clears the ' + plural(doneCount, 'exercise') + " you've ticked off and starts the timer again from 0:00.") +
      (timedAMinute ? " You've been going for " + formatElapsed(timerElapsedSec) + '.' : '') +
      (hasProgress ? " It can't be undone." : ''),
    cancelRestart: () => logic.s({ restartPrompt: false }),
    confirmRestart: () => {
      logic.s({ restartPrompt: false });
      doRestart();
    },
    longDate: longDay(selDate) + (st.yOff ? ', ' + selDate.getFullYear() : ''),
    // Nothing to tick off before the session's day, so no progress card then either.
    hasProgress: st.screen === 'edit' && !isCycleView && selList.length > 0 && !ctx.creating && !ctx.tplMode && !isFutureDay,
    progLabel: doneCount + ' of ' + selList.length + ' done',
    allDone: selList.length > 0 && doneCount === selList.length,
    progPct: selList.length ? Math.round((doneCount / selList.length) * 100) : 0,
    progNote:
      selList.length === 0
        ? ''
        : finished && doneCount < selList.length
          ? 'Finished · ' + doneCount + ' of ' + selList.length + ' ticked off.'
          : doneCount === 0
          ? // With "Done set" there, it says what to do; before the clock starts, the ticks are the way.
            setNow?.onDone || setNow?.onStart
            ? ''
            : 'Tick each exercise as you finish it.'
          : doneCount === selList.length
            ? hasEntry || (finished && !isPastDay)
              ? 'All done.'
              : timerState && !finished
                ? 'All done. Finish when you\'re ready.'
                : 'All done. Write down how it felt while it\'s fresh.'
            : selList.length - doneCount === 1
              ? 'One left. You’ve got this.'
              : doneCount + ' done, ' + (selList.length - doneCount) + ' to go.',
  };
}
