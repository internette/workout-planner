// Today's workout page (docs/specs/live-workout.md), worked out from one session's live state: the clock, how far
// through it is, the set card (the set up next with Done set, Start set or Resume), the rest and the timed set counting
// down, the set just done with Undo, and the exercise list. Plus the steps its buttons take. Plain data in and out, so
// the phone app draws exactly what the web app's workout page shows, with the web's words.

import { exLine, formatElapsed, idOf, isTimed, plural } from '../helpers';
import { splitSide } from '../sides';
import type { Exercise, LoggedSet, Model, SetLog } from '../types';
import { bestIn, bestSpoken } from './bests';
import type { Clock, HoldState, RestState } from './clock';
import { doneSet, type LiveSession } from './doneSet';
import { doneLine, planSet, setLabel, startSet } from './setLog';
import { GET_READY, justDoneIn, nextIn, nextLine, putBackSet, restIn, setCardButton, setsIn, timeIn, withStart, type NextSet, type SetCardButton } from './sets';

/** Each exercise's sets from every workout up to today except `skip`, for new bests, as the web counts them: a set
 * ticked off without being logged counts as the plan had it; timed sets are left out. */
export function setsBefore(model: Pick<Model, 'entries' | 'EXV' | 'done' | 'setLog'>, skip: string, todayIso: string): Record<string, LoggedSet[]> {
  const out: Record<string, LoggedSet[]> = {};
  for (const x of model.entries) {
    if (x.iso > todayIso || x.av.ride || idOf(x.av) === skip) continue;
    const ticked = model.done[idOf(x.av)] || [];
    const logged = model.setLog[idOf(x.av)] || {};
    for (const e of model.EXV[x.av.exKey] || []) {
      if (isTimed(e.sets)) continue;
      const sets = logged[e.name] && logged[e.name].length ? logged[e.name] : ticked.includes(e.name) ? [planSet(e)] : [];
      if (sets.length) out[e.name] = (out[e.name] || []).concat(sets);
    }
  }
  return out;
}

/** A set's weight and reps saved to start from (what Undo puts back): for set `set` of its exercise. */
export type SavedSet = { set: number; w: number | null; r: number | null; only?: boolean };

/** The live state plus what Undo leaves to start the next set from, by exercise. */
export type LiveState = LiveSession & { saved?: Record<string, SavedSet>; liveEx?: Record<string, Partial<Exercise>> };

/** A session's live state as saved: its ticks and set log. Sets done count the sets logged (all of them once ticked). */
export function sessionFrom(list: Exercise[], done: string[] | undefined, log: SetLog | undefined): LiveState {
  const names = done || [];
  const setLog = log || {};
  const setsDone: Record<string, number> = {};
  for (const e of list) {
    const n = names.includes(e.name) ? setsIn(e) : Math.min(setsIn(e) - 1, (setLog[e.name] || []).length);
    if (n > 0) setsDone[e.name] = n;
  }
  return { done: names, setsDone, setLog, clock: null, rest: null, hold: null, justDone: null };
}

const logOf = (s: LiveState, name: string): LoggedSet[] => s.setLog[name] || [];
const savedOf = (s: LiveState, name: string) => {
  const sv = (s.saved || {})[name];
  return sv && sv.set === (s.setsDone[name] || 0) + 1 ? sv : null;
};
/** Where the next set of an exercise starts: as saved, else the last one done in this session, else the plan. */
export const startOf = (s: LiveState, e: Exercise): LoggedSet => {
  const sv = savedOf(s, e.name);
  return sv ? { w: sv.w, r: sv.r } : startSet(e, logOf(s, e.name).filter((x) => !x.only));
};
const nextOf = (s: LiveState, list: Exercise[], after?: string): NextSet | null => {
  const n = nextIn(list, s.done, s.setsDone, after);
  return n ? { ...n, line: nextLine(n.e, n.set, n.of, startOf(s, n.e)) } : null;
};
const secsLeft = (x: { endsAt: number; pausedAt?: number | null }, now: number) => Math.max(0, Math.ceil((x.endsAt - (x.pausedAt ?? now)) / 1000));
export const clockSeconds = (c: Clock | null, now: number) => (c ? c.elapsed + (c.runningSince ? Math.floor((now - c.runningSince) / 1000) : 0) : 0);
const sideName = (name: string) => splitSide(name).base + (splitSide(name).side ? ' (' + splitSide(name).side + ')' : '');

export interface LiveInput {
  id: string;
  list: Exercise[];
  s: LiveState;
  /** Finished with Finish (it has a recorded time). */
  finished: boolean;
  now: number;
  /** Each exercise's sets from every session before this one, for new bests. */
  before?: Record<string, LoggedSet[]>;
  /** "Last time, Nov 28: 45 × 8, 45 × 8, 40 × 6" for an exercise, when there's one. */
  lastTime?: (name: string) => string;
}

export interface LiveRow {
  name: string;
  detail: string;
  bestNote: string;
  isDone: boolean;
  showSets: boolean;
  pips: boolean[];
  setsLabel: string;
  doneAria: string;
  /** Its pencil (rule 30): 'change' opens its sheet, 'fix' its done sets; none on the set card's exercise, a finished
   * timed one, or one not done once the workout's finished. */
  edit: 'change' | 'fix' | null;
}

export interface LiveView {
  timer: { show: boolean; label: string; button: 'Start' | 'Pause' | 'Resume'; canFinish: boolean; canRestart: boolean };
  /** Under way: the card sits right under the date line. */
  liveLayout: boolean;
  progress: { label: string; pct: number; allDone: boolean; note: string };
  setCard: null | {
    name: string;
    label: string;
    pips: boolean[];
    /** What it'll be logged as ("40 lb × 8"), while the workout is going; none for a timed set. */
    logged: string;
    button: SetCardButton;
    doneAria: string;
    startAria: string;
    lastTime: string;
  };
  rest: null | { label: string; secLeft: number; pct: number; totalLabel: string; paused: boolean; nextName: string; nextLine: string };
  hold: null | { name: string; set: string; line: string; lead: number; label: string; secLeft: number; pct: number; totalLabel: string; paused: boolean };
  justDone: null | { resting: boolean; label: string; value: string; best: null | { was: string; aria: string }; undoAria: string; top: boolean; change: null | { name: string; index: number; aria: string } };
  /** Everything ticked off while the clock is on: the big "Finish workout". */
  finishNow: boolean;
  rows: LiveRow[];
}

export function liveView(x: LiveInput): LiveView {
  const { id, list, s, finished, now } = x;
  const doneCount = list.filter((e) => s.done.includes(e.name)).length;
  const allDone = list.length > 0 && doneCount === list.length;
  const doneSel = allDone || finished;
  const running = !!s.clock && !!s.clock.runningSince;
  const going = !finished && (running || !s.clock);
  const n = doneSel ? null : nextOf(s, list);
  const rest = s.rest && s.rest.id === id ? s.rest : null;
  const hold = s.hold && s.hold.id === id ? s.hold : null;

  let setCard: LiveView['setCard'] = null;
  if (n) {
    const time = timeIn(n.e);
    const button = setCardButton({ canDone: going && !time, canStart: going && !!time, canResume: !!s.clock && !running && !finished });
    setCard = {
      name: n.e.name,
      label: (n.of > 1 ? 'Set ' + n.set + ' of ' + n.of : 'One set') + (time && !going ? ' · ' + time + ' sec' : ''),
      pips: Array.from({ length: n.of }, (_, i) => i < n.set - 1),
      logged: going && !time ? setLabel(startOf(s, n.e)) : '',
      button,
      doneAria: 'Done: ' + n.e.name + (n.of > 1 ? ', set ' + n.set + ' of ' + n.of : ''),
      startAria: 'Start: ' + n.e.name + (n.of > 1 ? ', set ' + n.set + ' of ' + n.of : '') + ', ' + time + ' seconds',
      lastTime: x.lastTime ? x.lastTime(n.e.name) : '',
    };
  }

  const restNext = rest ? nextOf(s, list, rest.after) : null;
  const restLeft = rest ? secsLeft(rest, now) : 0;
  const holdLeft = hold ? Math.min(hold.total, secsLeft(hold, now)) : 0;
  const holdNext = hold ? nextOf(s, list, hold.name) : null;

  // The set just done (rules 21 and 30b): under the rest while resting, then at the top of the set card.
  let justDone: LiveView['justDone'] = null;
  const jd = s.justDone;
  if (!hold && !finished && justDoneIn(jd, id, list, s.setsDone)) {
    const e = list.find((q) => q.name === jd.name)!;
    const logged = logOf(s, e.name);
    const was = !timeIn(e) && logged.length >= jd.set ? logged[jd.set - 1] : null;
    const resting = !!rest;
    const upNext = resting ? (restNext ? restNext.e.name : '') : (nextOf(s, list, e.name) || { e: { name: '' } }).e.name;
    const same = upNext === e.name;
    const top = resting && was ? bestIn(logged, (x.before || {})[e.name]) : null;
    justDone = {
      resting,
      top: !resting,
      label: resting ? (same ? 'Set ' + jd.set + ':' : e.name + ' set ' + jd.set + ':') : 'Just done, ' + (same ? 'set ' + jd.set : e.name + ' set ' + jd.set) + ':',
      value: was ? setLabel(was) : timeIn(e) ? timeIn(e) + ' sec' : '',
      best: top && top.set === jd.set - 1 ? { was: setLabel(top.s), aria: bestSpoken(top) } : null,
      undoAria: 'Undo set ' + jd.set + ' of ' + e.name,
      // A timed set has nothing to change, only Undo.
      change: was ? { name: e.name, index: jd.set - 1, aria: 'Change set ' + jd.set + ' of ' + e.name + ': ' + setLabel(was) } : null,
    };
  }

  const today = !doneSel;
  const rows: LiveRow[] = list.map((e) => {
    const isDone = s.done.includes(e.name);
    const of = setsIn(e);
    const count = isDone ? of : Math.min(s.setsDone[e.name] || 0, of - 1);
    const onCard = !!setCard && setCard.name === e.name;
    const plan = planSet(e);
    const edit: LiveRow['edit'] = onCard
      ? null
      : isDone
        ? !timeIn(e) && (s.setLog[e.name] || []).length ? 'fix' : null
        : finished
          ? null
          : timeIn(e) || plan.w != null || plan.r != null ? 'change' : null;
    return {
      name: e.name,
      edit,
      detail: [exLine(!isDone && !finished ? withStart(e, startOf(s, e)) : e, true), doneLine(s.setLog[e.name]), onCard && !isDone ? 'on the card above' : '']
        .filter(Boolean)
        .join(' · '),
      bestNote: bestIn(s.setLog[e.name], (x.before || {})[e.name]) ? 'New best' : '',
      isDone,
      showSets: today && !isDone,
      pips: Array.from({ length: of }, (_, i) => i < count),
      setsLabel: of > 1 ? 'Set ' + (count + 1) + ' of ' + of : 'One set',
      doneAria: sideName(e.name),
    };
  });

  const left = list.length - doneCount;
  return {
    timer: {
      show: !!s.clock || (!doneSel && !finished),
      label: formatElapsed(clockSeconds(s.clock, now)),
      button: !s.clock ? 'Start' : running ? 'Pause' : 'Resume',
      canFinish: !!s.clock,
      canRestart: !running && (!!s.clock || doneCount > 0 || finished),
    },
    liveLayout: !!s.clock && !finished,
    progress: {
      label: doneCount + ' of ' + list.length + ' done',
      pct: list.length ? Math.round((doneCount / list.length) * 100) : 0,
      allDone,
      note:
        list.length === 0
          ? ''
          : finished && doneCount < list.length
            ? 'Finished · ' + doneCount + ' of ' + list.length + ' ticked off.'
            : doneCount === 0
              ? setCard && (setCard.button === 'done' || setCard.button === 'start')
                ? ''
                : 'Tick each exercise as you finish it.'
              : allDone
                ? finished
                  ? 'All done.'
                  : s.clock
                    ? "All done. Finish when you're ready."
                    : "All done. Write down how it felt while it's fresh."
                : left === 1
                  ? 'One left. You’ve got this.'
                  : doneCount + ' done, ' + left + ' to go.',
    },
    setCard,
    rest: rest
      ? {
          label: formatElapsed(restLeft),
          secLeft: restLeft,
          pct: Math.round((restLeft / Math.max(1, rest.total)) * 100),
          totalLabel: formatElapsed(rest.total),
          paused: !!rest.pausedAt,
          nextName: restNext ? restNext.e.name : '',
          nextLine: restNext ? restNext.line : '',
        }
      : null,
    hold: hold
      ? {
          name: hold.name,
          set: holdNext && holdNext.of > 1 ? 'Set ' + holdNext.set + ' of ' + holdNext.of : 'One set',
          line: holdNext ? [timeIn(holdNext.e) + ' sec', restIn(holdNext.e) ? restIn(holdNext.e) + ' sec rest' : ''].filter(Boolean).join(' · ') : '',
          lead: hold.startsAt ? secsLeft({ endsAt: hold.startsAt, pausedAt: hold.pausedAt }, now) : 0,
          label: formatElapsed(holdLeft),
          secLeft: holdLeft,
          pct: Math.round((holdLeft / Math.max(1, hold.total)) * 100),
          totalLabel: formatElapsed(hold.total),
          paused: !!hold.pausedAt,
        }
      : null,
    justDone,
    finishNow: !!s.clock && !finished && allDone,
    rows,
  };
}

// The steps the page's buttons take. Each returns the new state and what to say to a screen reader; the caller saves
// `ticks` when there are some (ticking an exercise off or on, or Undo on a set that had ticked it).

type Step = { s: LiveState; announce: string; ticks?: { names: string[]; completed: boolean; log?: SetLog } };

const withClock = (s: LiveState, clock: Clock, now: number): LiveState => {
  const going = !!clock.runningSince;
  const gap = (x: { pausedAt?: number | null }) => (x.pausedAt ? now - x.pausedAt : 0);
  const rest = s.rest && (going ? (s.rest.pausedAt ? { ...s.rest, pausedAt: null, endsAt: s.rest.endsAt + gap(s.rest) } : s.rest) : s.rest.pausedAt ? s.rest : { ...s.rest, pausedAt: now });
  const hold =
    s.hold &&
    (going
      ? s.hold.pausedAt
        ? { ...s.hold, pausedAt: null, endsAt: s.hold.endsAt + gap(s.hold), ...(s.hold.startsAt ? { startsAt: s.hold.startsAt + gap(s.hold) } : {}) }
        : s.hold
      : s.hold.pausedAt
        ? s.hold
        : { ...s.hold, pausedAt: now });
  return { ...s, clock, rest, hold };
};

/** "Done set" on the set card, or when a timed set's time is up (rules 10, 24, 27): the shared step, logging the set
 * where it starts (as Undo left it, else carried on, else the plan). */
export function doneSetLive(s: LiveState, id: string, list: Exercise[], name: string, now: number, finished: boolean, setLogReady: boolean): Step | null {
  const e = list.find((q) => q.name === name);
  if (!e) return null;
  const of = setsIn(e);
  const count = Math.min(of, (s.setsDone[name] || 0) + 1);
  const sv = savedOf(s, name);
  const logged: LoggedSet | null = timeIn(e) ? null : { ...startOf(s, e), ...(sv && sv.only && count < of ? { only: true } : {}) };
  const step = doneSet(s, id, list, name, now, { logged, finished, setLogReady });
  if (!step) return null;
  const { [name]: _used, ...saved } = s.saved || {};
  return { s: { ...step.session, saved }, announce: step.announce, ...(step.ticks ? { ticks: step.ticks } : {}) };
}

/** Start, Pause or Resume on the clock: pausing pauses the rest or timed set where it stands (rule 3). */
export function toggleClock(s: LiveState, now: number): Step {
  if (!s.clock) return { s: withClock(s, { elapsed: 0, runningSince: now }, now), announce: 'Workout timer started.' };
  if (s.clock.runningSince) return { s: withClock(s, { elapsed: clockSeconds(s.clock, now), runningSince: null }, now), announce: 'Paused.' };
  return { s: withClock(s, { elapsed: s.clock.elapsed, runningSince: now }, now), announce: 'Resumed.' };
}

/** "Start set" on a timed set: a few seconds to get ready, then its time counts down. Starts the clock if it isn't going. */
export function startHold(s: LiveState, id: string, list: Exercise[], name: string, now: number): Step | null {
  const e = list.find((q) => q.name === name);
  const time = e ? timeIn(e) : 0;
  if (!e || !time) return null;
  const of = setsIn(e);
  const set = Math.min(of, (s.setsDone[name] || 0) + 1);
  const startsAt = now + GET_READY * 1000;
  const hold: HoldState = { id, name, startsAt, endsAt: startsAt + time * 1000, total: time };
  const clock = !s.clock || !s.clock.runningSince ? { elapsed: s.clock ? s.clock.elapsed : 0, runningSince: now } : s.clock;
  return {
    s: { ...s, hold, rest: null, clock },
    announce: 'Get ready. ' + (of > 1 ? 'Set ' + set + ' of ' + of + ', ' : '') + time + ' seconds, starting in ' + GET_READY + '.',
  };
}

/** "+30 sec" on the rest or the timed set. */
export function addTime(s: LiveState, sec: number): Step {
  if (s.hold) return { s: { ...s, hold: { ...s.hold, endsAt: s.hold.endsAt + sec * 1000, total: s.hold.total + sec } }, announce: sec + ' seconds longer.' };
  if (s.rest) return { s: { ...s, rest: { ...s.rest, endsAt: s.rest.endsAt + sec * 1000, total: s.rest.total + sec } }, announce: 'Rest ' + sec + ' seconds longer.' };
  return { s, announce: '' };
}

/** The rest has run out (or Done set under it ended it early): it goes, and says what's next. */
export function endRest(s: LiveState, list: Exercise[]): Step {
  const r = s.rest;
  const n = r ? nextOf(s, list, r.after) : null;
  return { s: { ...s, rest: null }, announce: "Rest's over." + (n ? ' Up next: ' + n.e.name + (n.of > 1 ? ', set ' + n.set + ' of ' + n.of : '') + '.' : '') };
}

/** Changed your mind during Get ready: the set isn't started, and nothing is counted. */
export const cancelHold = (s: LiveState): Step => ({ s: { ...s, hold: null }, announce: 'Set not started.' });

/** Undo on the set just done (rule 30b): it counts as not done, its log goes, and the next set starts where it was
 * logged. The rest after it stops; the clock keeps going. */
export function undoSet(s: LiveState, id: string, list: Exercise[], finished: boolean, setLogReady: boolean): (Step & { notice: string }) | null {
  const jd = s.justDone;
  if (!justDoneIn(jd, id, list, s.setsDone)) return null;
  const e = list.find((q) => q.name === jd.name)!;
  const wasTicked = s.done.includes(e.name);
  const back = putBackSet(e, s.done, s.setsDone, logOf(s, e.name));
  if (!back) return null;
  const log = timeIn(e) ? undefined : { ...s.setLog, [e.name]: back.logged };
  const { [e.name]: _old, ...savedLeft } = s.saved || {};
  const what = back.was ? setLabel(back.was) : '';
  const notice = 'Set ' + jd.set + ' of ' + sideName(e.name) + ' put back' + (what ? ', at ' + what : '') + '.';
  const done = wasTicked ? back.done : s.done;
  return {
    s: { ...s, done, setsDone: back.sets, setLog: log || s.setLog, saved: back.saved ? { ...savedLeft, [e.name]: back.saved } : savedLeft, rest: null, hold: null, justDone: null },
    announce: notice,
    notice,
    ticks: wasTicked || (log && setLogReady) ? { names: done, completed: done.length === list.length || finished, ...(log ? { log } : {}) } : undefined,
  };
}

/** Ticking a whole exercise off from the list: its sets still to do logged as they'd go (as "Done set" for each). */
export function tickExercise(s: LiveState, list: Exercise[], name: string, finished: boolean): (Step & { notice: string }) | null {
  const e = list.find((q) => q.name === name);
  if (!e || s.done.includes(name)) return null;
  const of = setsIn(e);
  const had = Math.min(of, s.setsDone[name] || 0);
  const names = s.done.concat([name]);
  let log: SetLog | undefined;
  let what = '';
  if (!timeIn(e)) {
    const sv = savedOf(s, name);
    const first = startOf(s, e);
    const only = !!sv && !!sv.only && of - had > 1;
    const after = only ? startSet(e, logOf(s, name).filter((q) => !q.only)) : first;
    const rest = Array.from({ length: of - had }, (_, i) => (i === 0 ? (only ? { ...first, only: true } : first) : after));
    log = { ...s.setLog, [name]: logOf(s, name).slice(0, had).concat(rest) };
    what = setLabel(first);
  }
  const k = of - had;
  const notice = k > 0 ? 'Logged ' + plural(k, 'set') + ' of ' + name + (what ? ' at ' + what : '') + '.' : name + ' marked done.';
  const { [name]: _gone, ...saved } = s.saved || {};
  return {
    s: {
      ...s,
      done: names,
      setsDone: { ...s.setsDone, [name]: of },
      setLog: log || s.setLog,
      saved,
      hold: s.hold && s.hold.name === name ? null : s.hold,
      rest: s.rest && s.rest.after === name ? null : s.rest,
      justDone: null,
    },
    notice,
    announce: notice + ' ' + names.length + ' of ' + list.length + ' exercises done.',
    ticks: { names, completed: names.length === list.length || finished, ...(log ? { log } : {}) },
  };
}

/** Unticking an exercise: its sets start again from the first, and what they were logged as goes too. */
export function untickExercise(s: LiveState, list: Exercise[], name: string, finished: boolean): Step & { notice: string } {
  const names = s.done.filter((q) => q !== name);
  const logged = logOf(s, name).length;
  const { [name]: _cleared, ...logLeft } = s.setLog;
  const { [name]: _gone, ...saved } = s.saved || {};
  const notice = logged > 0 ? 'Cleared ' + plural(logged, 'set') + ' of ' + name + '.' : name + ' unmarked.';
  return {
    s: { ...s, done: names, setsDone: { ...s.setsDone, [name]: 0 }, setLog: logLeft, saved, justDone: null },
    notice,
    announce: notice + ' ' + names.length + ' of ' + list.length + ' done.',
    ticks: { names, completed: names.length === list.length || finished, log: logLeft },
  };
}

export type { RestState, HoldState };
