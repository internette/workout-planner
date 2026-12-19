import { exLine, formatElapsed, idOf, isoOf, isTimed, noticePatch, plural, splitSetsReps } from '@/frontend/shared/helpers';
import { laterWorkouts } from './laterWorkouts';
import type { Ctx } from '../planner/store/types';
import type { PlannerState } from '../planner/store/state';
import type { Entry, Exercise, LoggedSet, SetLog } from '@/frontend/data/plannerData';
import { weightStep, stepWeight } from '@/frontend/shared/weightSteps';
import { offPlan, planSet, setLabel, startSet as startFrom, typedSet } from './setLog';
import { bestIn, bestSpoken } from './bests';
import { countAt } from './clock';
import { pairName, splitSide } from '@/frontend/shared/sides';

// Sets, and the rest between them. Each "Done set" counts one; the last of an exercise's sets ticks it off, the same
// as its tick does. After a set, that exercise's rest counts down (unless nothing is left to do), with the next set
// up. A timed set (a plank, a dead hang) is started instead, counts down its time, and is done when the time is up or
// at "Done set". Sets done are kept in this browser with the clock; ticked exercises are saved, as before.
// Each "Done set" also logs what that set was (its weight and reps, as changed on the card, else where it started;
// see setLog.ts), saved with the ticks once the set log migration has run.

/** How many sets an exercise has: the "4" of "4 × 8", or one when it doesn't say. */
export const setsIn = (e: Pick<Exercise, 'sets'>) => Math.max(1, Number(splitSetsReps(e.sets).sets) || 1);

/** An exercise's rest, in seconds: the "90" of "90 sec", or none. */
export const restIn = (e: Pick<Exercise, 'rest'>) => {
  const m = /\d+/.exec(e.rest || '');
  return m ? Number(m[0]) : 0;
};

/** The seconds to get ready after "Start set", before a timed set's time starts counting. */
export const GET_READY = 5;

/** A timed set's seconds: the "45" of "3 × 45 sec", or 0 for sets counted in reps. */
export const timeIn = (e: Pick<Exercise, 'sets'>) => (isTimed(e.sets) ? Number(splitSetsReps(e.sets).time) || 0 : 0);

/** The next set to do: the first exercise not ticked off, and which of its sets. */
export type NextSet = { e: Exercise; set: number; of: number; line: string };

// The exercise just done carries on until its sets are done, then one already started, before the first still to
// do in the list.
// A side's pair (Left and Right of one exercise) is done one side at a time: all of one side's sets, then straight
// on to the other side's, so it runs Left 1, Left 2, Left 3, Right 1, Right 2, Right 3. Left first when neither is
// started.
export const nextIn = (list: Exercise[], done: string[], sets: Record<string, number>, after?: string): NextSet | null => {
  const left = list.filter((x) => done.indexOf(x.name) === -1);
  const afterPair = after ? pairName(after) : null;
  const first =
    left.find((x) => x.name === after) ||
    left.find((x) => x.name === afterPair) ||
    left.find((x) => (sets[x.name] || 0) > 0) ||
    left[0];
  const pair = first ? pairName(first.name) : null;
  const e = first
    ? left
        .filter((x) => x.name === first.name || x.name === pair)
        .sort((p, q) => (sets[q.name] || 0) - (sets[p.name] || 0) || (splitSide(p.name).side === 'Left' ? -1 : 1))[0]
    : undefined;
  if (!e) return null;
  const of = setsIn(e);
  const set = Math.min(of, (sets[e.name] || 0) + 1);
  const time = timeIn(e);
  return {
    e,
    set,
    of,
    line: nextLine(e, set, of),
  };
};

/** True when where a set starts (saved, or carried on from the last set done) isn't what the plan says. */
const offPlanStart = (e: Pick<Exercise, 'sets' | 'weight'>, start?: LoggedSet | null): start is LoggedSet => {
  if (!start || timeIn(e)) return false;
  const plan = planSet(e);
  return (start.w != null && start.w !== plan.w) || (start.r != null && start.r !== plan.r);
};

/** "Set 2 of 3 · 40 lb", as under "Up next" in the rest. Once the set starts somewhere other than the plan (saved with
 * "Save set", or carried on from the last set done), it shows that, as on the set card: "Set 2 of 3 · 45 lb × 8". */
export const nextLine = (e: Exercise, set: number, of: number, start?: LoggedSet | null) => {
  const time = timeIn(e);
  const what = offPlanStart(e, start) ? setLabel(start) : exLine({ weight: e.weight, band: e.band });
  return [of > 1 ? 'Set ' + set + ' of ' + of : '', time ? time + ' sec' : '', what].filter(Boolean).join(' · ');
};

/** An exercise as its next set will go: its sets' reps and its weight as saved or carried on, in place of the plan's,
 * for its line on today's session ("3 × 10 · 45 lb · 60 sec rest"). As planned when nothing's changed. */
export const withStart = <T extends Pick<Exercise, 'sets' | 'weight'>>(e: T, start?: LoggedSet | null): T => {
  if (!offPlanStart(e, start)) return e;
  const n = splitSetsReps(e.sets).sets;
  return {
    ...e,
    sets: start.r != null && n ? n + ' × ' + start.r : e.sets,
    weight: start.w != null ? start.w + ' lb' : e.weight,
  };
};

/** Which sets of an exercise a change in its sheet reaches: "Sets 2–3 still to do", or "Set 3 still to do". */
export const stillToDo = (set: number, of: number) =>
  set >= of ? 'Set ' + of + ' still to do' : 'Sets ' + set + '–' + of + ' still to do';

/** What the notice says once the sheet is saved (rule 28): "Bench Press: sets 2–3 now 45 lb × 8.", with "both sides"
 * when the other side took it too, and how many later workouts did (rule 28b). `set` past `of` means the change
 * finished the exercise ("Bench Press finished at 2 sets."). */
export const changedNote = (name: string, set: number, of: number, label: string, both: boolean, later: number) => {
  const { base, side } = splitSide(name);
  const who = base + (side && !both ? ' (' + side + ')' : '');
  if (set > of) return who + ' finished at ' + plural(of, 'set') + (both ? ', both sides' : '') + '.';
  return (
    who +
    ': ' +
    (set >= of ? 'set ' + of : 'sets ' + set + '–' + of) +
    ' now ' +
    label +
    (both ? ', both sides' : '') +
    '.' +
    (later > 0 ? ' Also in ' + plural(later, 'later workout') + '.' : '')
  );
};

/** "Set 1 fixed.", "Sets 1 and 3 fixed.", "Sets 1, 2 and 3 fixed.": done sets fixed (`changed`, 1 for the first). */
export const fixedPart = (changed: number[]) => {
  if (!changed.length) return '';
  if (changed.length === 1) return 'Set ' + changed[0] + ' fixed.';
  return 'Sets ' + changed.slice(0, -1).join(', ') + ' and ' + changed[changed.length - 1] + ' fixed.';
};

/** The notice after fixing a finished exercise's sets (rule 30): "Bench Press set 2 fixed: 40 lb × 7.", or
 * "Bench Press: sets 1 and 2 fixed." for more than one. */
export const fixedNote = (name: string, changed: number[], label: string) => {
  const { base, side } = splitSide(name);
  const who = base + (side ? ' (' + side + ')' : '');
  if (changed.length === 1) return who + ' set ' + changed[0] + ' fixed' + (label ? ': ' + label : '') + '.';
  return who + ': ' + fixedPart(changed).charAt(0).toLowerCase() + fixedPart(changed).slice(1);
};

/** Done sets as fixed (`typed`, one per set logged): each set takes what was typed, a set saved for itself alone stays
 * so. Which changed, 1 for the first. */
export const fixLog = (logged: LoggedSet[], typed: { w: string; r: string }[]) => {
  const sets = logged.map((x, i) => (typed[i] ? (x.only ? { ...typedSet(x, typed[i].w, typed[i].r), only: true } : typedSet(x, typed[i].w, typed[i].r)) : x));
  const changed = sets.map((x, i) => (x.w !== logged[i].w || x.r !== logged[i].r ? i + 1 : 0)).filter(Boolean);
  return { sets, changed };
};

/** Today's numbers for an exercise, as changes for Edit to start from (rule 28): its sets and rest as changed in the
 * sheet (`e` has them laid over it), and the weight and reps where the next set starts (`start`), when off the plan.
 * Only what differs from `plan` (the exercise as saved). The reps go into the sets ("4 × 6"); a timed set keeps its own. */
export const todayFields = (plan: Pick<Exercise, 'sets' | 'weight' | 'rest'>, e: Pick<Exercise, 'sets' | 'weight' | 'rest'>, start: LoggedSet) => {
  const out: { sets?: string; weight?: string; rest?: string } = {};
  const p = splitSetsReps(e.sets);
  const was = planSet(e);
  const reps = !p.time && start.r != null && start.r !== was.r ? String(start.r) : p.reps;
  const pp = splitSetsReps(plan.sets);
  if (p.sets !== pp.sets || reps !== pp.reps || p.time !== pp.time) out.sets = p.time ? e.sets : p.sets + ' × ' + reps;
  if (!p.time && start.w != null && start.w !== was.w) out.weight = start.w + ' lb';
  if ((e.rest || '') !== (plan.rest || '')) out.rest = e.rest || '';
  return out;
};

/** "Sets and rest · 3 sets, 90 sec rest", the folded line in the sheet. */
export const setsRestLine = (sets: number, rest: number) =>
  'Sets and rest · ' + plural(sets, 'set') + (rest > 0 ? ', ' + rest + ' sec rest' : ', no rest');

/** The sheet's Sets, Rest and Time as numbers: never fewer sets than are done (nor under one), rest never below
 * nothing, a timed set's time never under 5 seconds. Empty or unreadable boxes keep what the exercise has. */
export const sheetNumbers = (e: Pick<Exercise, 'sets' | 'rest'>, done: number, typed: { sets?: string; rest?: string; t?: string }) => {
  const n = (text: string | undefined, fallback: number) => {
    const v = parseInt(text || '', 10);
    return isNaN(v) ? fallback : v;
  };
  return {
    sets: Math.max(1, done, n(typed.sets, setsIn(e))),
    rest: Math.max(0, n(typed.rest, restIn(e))),
    t: timeIn(e) ? Math.max(5, n(typed.t, timeIn(e))) : 0,
  };
};

/** What the sheet changes in an exercise for today (rule 28), laid over it: its sets string with the new number of
 * sets (and a timed set's new time), and its rest. Only what differs from `e`; the reps stay as planned (a change to
 * them is kept with the weight, as where the sets start). */
export const liveFieldsOf = (e: Pick<Exercise, 'sets' | 'rest'>, v: { sets: number; rest: number; t: number }) => {
  const out: { sets?: string; rest?: string } = {};
  const p = splitSetsReps(e.sets);
  if (v.sets !== setsIn(e) || (p.time && v.t !== timeIn(e)))
    out.sets = p.time ? v.sets + ' × ' + v.t + ' sec' : p.reps ? v.sets + ' × ' + p.reps : String(v.sets);
  if (v.rest !== restIn(e)) out.rest = v.rest > 0 ? v.rest + ' sec' : '';
  return out;
};

/** A change to later workouts the other way round, for Undo: back by the same amount. */
export const backChange = <T extends { from: unknown; to: unknown }>(c: T): T => ({ ...c, from: c.to, to: c.from });

/** The set just done, which the card keeps showing with Change and Undo until the next Done set (rule 21). */
export type JustDone = { id: string; name: string; set: number };

/** Whether the set just done is still the last one done of its exercise in this session (not ticked, unticked,
 * swapped or started over since), so Undo would take back the right one. */
export const justDoneIn = (jd: JustDone | null | undefined, id: string, list: Pick<Exercise, 'name'>[], sets: Record<string, number>): jd is JustDone =>
  !!jd && jd.id === id && list.some((x) => x.name === jd.name) && (sets[jd.name] || 0) === jd.set && jd.set > 0;

/** Takes back an exercise's last set done (rule 30b): one set fewer, unticked, and its log without it. `saved` is what
 * the set comes back at when that isn't where it would start anyway: as it was logged, for itself alone if it was. */
export const putBackSet = (e: Exercise, done: string[], sets: Record<string, number>, logged: LoggedSet[]) => {
  const count = sets[e.name] || 0;
  if (count < 1) return null;
  const was = !timeIn(e) && logged.length >= count ? logged[count - 1] : null;
  const left = logged.length >= count ? logged.slice(0, count - 1) : logged;
  const base = startFrom(e, left.filter((x) => !x.only));
  const saved = was && (was.w !== base.w || was.r !== base.r) ? { set: count, w: was.w, r: was.r, only: !!was.only } : null;
  return {
    done: done.filter((x) => x !== e.name),
    sets: Object.assign({}, sets, { [e.name]: count - 1 }),
    logged: left,
    was,
    saved,
  };
};

export function setsFor(ctx: Ctx) {
  const { logic, st, instList, actualMinutes, isDoneEntry } = ctx;
  const entry = (id: string) => logic.model.entries.find((x) => x.av.id === id) || null;
  // A session's exercises in the order they were put in, with their edits.
  // `live` false: without today's changes from the exercise sheet (as saved).
  const exercisesOf = (a: Entry, live = true): Exercise[] => {
    const id = idOf(a);
    const order = (st.exOrder || {})[id] || [];
    const rank = (n: string) => (order.indexOf(n) === -1 ? order.length : order.indexOf(n));
    return instList(a.exKey, id)
      .map((e, ix) => ({ e: Object.assign({}, e, (st.fields || {})[id + '|' + e.name] || {}, (live && (st.liveEx || {})[id + '|' + e.name]) || {}), ix }))
      .sort((p, q) => rank(p.e.name) - rank(q.e.name) || p.ix - q.ix)
      .map(({ e }) => e);
  };
  const setsDoneOf = (id: string, name: string) => ((st.setsDone || {})[id] || {})[name] || 0;
  /** The sets of an exercise logged so far in a session. */
  const logOf = (id: string, name: string): LoggedSet[] => ((st.setLog || {})[id] || {})[name] || [];
  /** The next set's weight and reps as saved with "Save set", if it's still the set up next. */
  const savedOf = (id: string, name: string) => {
    const sv = (st.setSaved || {})[id + '|' + name];
    return sv && sv.set === setsDoneOf(id, name) + 1 ? sv : null;
  };
  /** Where a set starts without a saved one: the last one done in this session (not one saved for itself alone), else
   * the plan. */
  const baseOf = (id: string, e: Exercise) => startFrom(e, logOf(id, e.name).filter((x) => !x.only));
  /** Where the next set of an exercise starts: as saved for it, else the last one done in this session, else the plan. */
  const startOf = (id: string, e: Exercise): LoggedSet => {
    const sv = savedOf(id, e.name);
    return sv ? { w: sv.w, r: sv.r } : baseOf(id, e);
  };
  /** The saves still waiting, without this exercise's. */
  const savedWithout = (id: string, name: string) => {
    const { [id + '|' + name]: _gone, ...left } = st.setSaved || {};
    return left;
  };
  /** The sets still to do of an exercise, logged as they'd go: the next as saved, the rest as they'd start after it. */
  const restOfSets = (id: string, e: Exercise, n: number): LoggedSet[] => {
    const sv = savedOf(id, e.name);
    const first = startOf(id, e);
    const only = !!sv && sv.only && n > 1;
    const after = only ? baseOf(id, e) : first;
    return Array.from({ length: n }, (_, i) => (i === 0 ? (only ? { ...first, only: true } : first) : after));
  };
  /** The next set opened to change, if it's this one. */
  const draftOf = (id: string, nm: string) => {
    const d = st.setDraft;
    return d && d.id === id && d.name === nm && d.set == null ? d : null;
  };
  /** A set already done, opened to change, in this session. */
  const fixOf = (id: string) => {
    const d = st.setDraft;
    return d && d.id === id && d.set != null ? (d as typeof d & { set: number }) : null;
  };
  const draftStr = (n: number | null) => (n == null ? '' : String(n));
  const nextSet = (id: string, after?: string): NextSet | null => {
    const at = entry(id);
    if (!at || at.av.ride) return null;
    const n = nextIn(exercisesOf(at.av), (st.done || {})[id] || [], (st.setsDone || {})[id] || {}, after);
    // What it'll start at, as saved or carried on, in place of the plan's weight.
    return n ? { ...n, line: nextLine(n.e, n.set, n.of, startOf(id, n.e)) } : null;
  };
  // The rest that's counting down, if its session is still being done.
  const restNow = (() => {
    const r = st.rest;
    const at = r ? entry(r.id) : null;
    return r && at && !isDoneEntry(at.av) ? r : null;
  })();

  // The timed set counting down, if its session is still being done.
  const holdNow = (() => {
    const h = st.hold;
    const at = h ? entry(h.id) : null;
    return h && at && !isDoneEntry(at.av) ? h : null;
  })();

  /** Starts a timed set: its time counts down, and it's done when the time is up. Starts the clock if it isn't going. */
  const startSet = (id: string, name: string) => {
    const at = entry(id);
    if (!at || at.av.ride) return;
    const e = exercisesOf(at.av).find((x) => x.name === name);
    const time = e ? timeIn(e) : 0;
    if (!e || !time) return;
    const now = Date.now();
    const clock = (st.workoutTimer || {})[id];
    const of = setsIn(e);
    const set = Math.min(of, setsDoneOf(id, name) + 1);
    const startsAt = now + GET_READY * 1000;
    logic.s({
      hold: { id, name, startsAt, endsAt: startsAt + time * 1000, total: time },
      rest: null,
      ...(!clock || !clock.runningSince
        ? { workoutTimer: Object.assign({}, st.workoutTimer, { [id]: { elapsed: clock ? clock.elapsed : 0, runningSince: now } }) }
        : {}),
      announce: 'Get ready. ' + (of > 1 ? 'Set ' + set + ' of ' + of + ', ' : '') + time + ' seconds, starting in ' + GET_READY + '.',
    });
  };

  /** Counts a set of an exercise done; the last one ticks it off. Starts the clock if it isn't going. */
  const completeSet = (id: string, name: string) => {
    const at = entry(id);
    if (!at || at.av.ride) return;
    const list = exercisesOf(at.av);
    const e = list.find((x) => x.name === name);
    const done = (st.done || {})[id] || [];
    if (!e || done.indexOf(name) !== -1) return;
    const of = setsIn(e);
    const count = Math.min(of, setsDoneOf(id, name) + 1);
    const sets = Object.assign({}, (st.setsDone || {})[id], { [name]: count });
    const patch: Partial<PlannerState> = { setsDone: Object.assign({}, st.setsDone, { [id]: sets }), hold: null, tickUndo: null };
    const now = Date.now();
    const clock = (st.workoutTimer || {})[id];
    if (!clock || !clock.runningSince)
      patch.workoutTimer = Object.assign({}, st.workoutTimer, {
        [id]: { elapsed: clock ? clock.elapsed : 0, runningSince: now },
      });
    // What the set was, unless it's a timed one: as changed on the card, else where it started.
    let log: SetLog | undefined;
    if (!timeIn(e)) {
      const start = startOf(id, e);
      const d = draftOf(id, name);
      const sv = savedOf(id, name);
      const prior = logOf(id, name).slice(0, count - 1);
      const now: LoggedSet = d ? typedSet(start, d.w, d.r) : start;
      // Saved for this set alone: marked, so the next one starts where it would have.
      if (sv && sv.only && count < of) now.only = true;
      log = Object.assign({}, (st.setLog || {})[id], { [name]: prior.concat([now]) });
      patch.setLog = Object.assign({}, st.setLog, { [id]: log });
    }
    patch.setDraft = null;
    patch.setSaved = savedWithout(id, name);
    patch.justDone = { id, name, set: count };
    const ticked = count >= of;
    const names = ticked ? done.concat([name]) : done;
    if (ticked) patch.done = Object.assign({}, st.done, { [id]: names });
    const next = nextIn(list, names, sets, name);
    const rest = restIn(e);
    // Straight on to the other side once this side's sets are all done: that side has rested meanwhile.
    const toOtherSide = ticked && !!next && next.e.name === pairName(name);
    patch.rest = next && rest > 0 && !toOtherSide ? { id, after: name, endsAt: now + rest * 1000, total: rest } : null;
    patch.announce =
      (ticked ? name + ' done. ' + names.length + ' of ' + list.length + ' exercises done.' : 'Set ' + count + ' of ' + of + ' done.') +
      (patch.rest ? ' Rest ' + rest + ' seconds.' : '');
    logic.s(patch);
    // A set that doesn't tick its exercise off is saved too, once its weight and reps can be.
    if (ticked || (log && logic.model.setLogReady))
      logic.saveTicks(id, names, names.length === list.length || actualMinutes(at.av) > 0, log);
  };

  /** What to put back on "Undo" after a whole exercise is ticked off or unticked. */
  const undoPrev = (): NonNullable<PlannerState['tickUndo']>['prev'] => ({ done: st.done, setsDone: st.setsDone, setLog: st.setLog });
  const completedOf = (at: { av: Entry }, names: string[], list: Exercise[]) => names.length === list.length || actualMinutes(at.av) > 0;

  /** Ticks a whole exercise off: the sets still to do are logged as they'd go (as the last one done, else the plan),
   * the same as "Done set" for each. Says so, with "Undo". */
  const completeAll = (id: string, name: string) => {
    const at = entry(id);
    if (!at || at.av.ride) return;
    const list = exercisesOf(at.av);
    const e = list.find((x) => x.name === name);
    const done = (st.done || {})[id] || [];
    if (!e || done.indexOf(name) !== -1) return;
    const of = setsIn(e);
    const had = Math.min(of, setsDoneOf(id, name));
    const names = done.concat([name]);
    const patch: Partial<PlannerState> = {
      done: Object.assign({}, st.done, { [id]: names }),
      setsDone: Object.assign({}, st.setsDone, { [id]: Object.assign({}, (st.setsDone || {})[id], { [name]: of }) }),
    };
    let log: SetLog | undefined;
    let what = '';
    if (!timeIn(e)) {
      const start = startOf(id, e);
      const prior = logOf(id, name).slice(0, had);
      log = Object.assign({}, (st.setLog || {})[id], { [name]: prior.concat(restOfSets(id, e, of - had)) });
      patch.setLog = Object.assign({}, st.setLog, { [id]: log });
      what = setLabel(start);
    }
    if (st.setDraft && st.setDraft.id === id && st.setDraft.name === name) patch.setDraft = null;
    patch.setSaved = savedWithout(id, name);
    if (st.hold && st.hold.id === id && st.hold.name === name) patch.hold = null;
    if (st.rest && st.rest.id === id && st.rest.after === name) patch.rest = null;
    const n = of - had;
    const text =
      n > 0 ? 'Logged ' + plural(n, 'set') + ' of ' + name + (what ? ' at ' + what : '') + '.' : name + ' marked done.';
    patch.tickUndo = { key: id, text, prev: undoPrev() };
    patch.justDone = null;
    patch.announce = text + ' ' + names.length + ' of ' + list.length + ' exercises done.';
    logic.s(patch);
    logic.saveTicks(id, names, completedOf(at, names, list), log);
  };

  /** Ticks every exercise still to do off at once, each logged as planned (as completeAll does for one): "I did it" on a
   * workout gone by. One save, and one "Undo" that puts all of them back. Returns how many sets it logged. */
  const completeEvery = (id: string): number => {
    const at = entry(id);
    if (!at || at.av.ride) return 0;
    const list = exercisesOf(at.av);
    const done = (st.done || {})[id] || [];
    const names = done.slice();
    const setsDone = Object.assign({}, (st.setsDone || {})[id]);
    const log: SetLog = Object.assign({}, (st.setLog || {})[id]);
    let n = 0;
    for (const e of list) {
      if (names.indexOf(e.name) !== -1) continue;
      const of = setsIn(e);
      const had = Math.min(of, setsDoneOf(id, e.name));
      names.push(e.name);
      setsDone[e.name] = of;
      if (!timeIn(e)) log[e.name] = logOf(id, e.name).slice(0, had).concat(restOfSets(id, e, of - had));
      n += of - had;
    }
    const text = 'Logged ' + plural(n, 'set') + ' as planned.';
    logic.s({
      done: Object.assign({}, st.done, { [id]: names }),
      setsDone: Object.assign({}, st.setsDone, { [id]: setsDone }),
      setLog: Object.assign({}, st.setLog, { [id]: log }),
      setSaved: Object.fromEntries(Object.entries(st.setSaved || {}).filter(([k]) => k.indexOf(id + '|') !== 0)),
      pastDraft: null,
      tickUndo: { key: id, text, prev: undoPrev() },
      justDone: null,
      announce: text,
    });
    logic.saveTicks(id, names, completedOf(at, names, list), log);
    return n;
  };

  /** Unticks an exercise: its sets start again from the first, and what they were logged as goes too. Says so, with
   * "Undo" to put them back. */
  const clearAll = (id: string, name: string) => {
    const at = entry(id);
    if (!at || at.av.ride) return;
    const list = exercisesOf(at.av);
    const done = (st.done || {})[id] || [];
    const names = done.filter((x) => x !== name);
    const logged = logOf(id, name).length;
    const { [name]: _cleared, ...logLeft } = (st.setLog || {})[id] || {};
    const text = logged > 0 ? 'Cleared ' + plural(logged, 'set') + ' of ' + name + '.' : name + ' unmarked.';
    logic.s({
      done: Object.assign({}, st.done, { [id]: names }),
      setsDone: Object.assign({}, st.setsDone, { [id]: Object.assign({}, (st.setsDone || {})[id], { [name]: 0 }) }),
      setLog: Object.assign({}, st.setLog, { [id]: logLeft }),
      setSaved: savedWithout(id, name),
      tickUndo: logged > 0 || setsDoneOf(id, name) > 0 ? { key: id, text, prev: undoPrev() } : null,
      justDone: null,
      announce: text + ' ' + names.length + ' of ' + list.length + ' done.',
    });
    logic.saveTicks(id, names, completedOf(at, names, list), logLeft);
  };

  /** Puts a session's ticks, sets and log back as they were before the last whole-exercise tick or untick. */
  const undoTick = () => {
    const u = logic.state.tickUndo;
    if (!u) return;
    // A change saved in the exercise's sheet: its sets still to do go back as they were, and the later workouts it
    // reached move back by the same amount.
    if (u.saved) {
      const later = u.saved.later;
      logic.s({
        setSaved: u.saved.setSaved,
        liveEx: u.saved.liveEx,
        ...(u.saved.ticked ? { done: u.prev.done } : {}),
        ...(u.saved.fixed ? { setLog: u.prev.setLog } : {}),
        tickUndo: null,
        announce: 'Put back.',
      });
      const back = entry(u.key);
      if ((u.saved.ticked || u.saved.fixed) && back) {
        const names = ((u.saved.ticked ? u.prev.done : st.done) || {})[u.key] || [];
        const log = ((u.saved.fixed ? u.prev.setLog : st.setLog) || {})[u.key];
        logic.saveTicks(u.key, names, completedOf(back, names, exercisesOf(back.av)), log);
      }
      if (later)
        logic.save(() =>
          import('@/frontend/data/plannerData').then((db) => db.spreadPlanSets(later.runId, later.entryId, isoOf(new Date()), later.changes.map(backChange))),
        );
      return;
    }
    const at = entry(u.key);
    const back = u.swapBack;
    logic.s({
      ...u.prev,
      ...(back && back.exOrder ? { exOrder: { ...st.exOrder, [u.key]: back.exOrder } } : {}),
      tickUndo: null,
      justDone: null,
      announce: 'Put back.',
    });
    if (!at) return;
    const names = (u.prev.done || {})[u.key] || [];
    // A swap: the exercises go back as they were too (saved as this session's list, like the swap itself).
    if (back) {
      logic.queueWaiting(u.key, { swap: back.list });
      logic.applyWaiting();
      return logic.saveTicks(u.key, names, names.length === back.list.length || actualMinutes(at.av) > 0, (u.prev.setLog || {})[u.key] || {});
    }
    logic.saveTicks(u.key, names, completedOf(at, names, exercisesOf(at.av)), (u.prev.setLog || {})[u.key] || {});
  };

  // ---- A past session: an exercise opened to fill in what its sets were, then saved all at once.
  const pastOf = (id: string, name: string) => {
    const d = logic.state.pastDraft;
    return d && d.id === id && d.name === name ? d : null;
  };
  /** Opens an exercise of a past session: its sets as logged, else each as the plan has it. Closes it if it's open. */
  const openPast = (id: string, e: Exercise) => {
    if (pastOf(id, e.name)) return logic.s({ pastDraft: null });
    const logged = logOf(id, e.name);
    const plan = planSet(e);
    const sets = Array.from({ length: Math.max(setsIn(e), logged.length) }, (_, i) => logged[i] || logged[logged.length - 1] || plan);
    logic.s({ pastDraft: { id, name: e.name, sets: sets.map((x) => ({ w: draftStr(x.w), r: draftStr(x.r) })) } });
  };
  const putPast = (i: number, key: 'w' | 'r', text: string) => {
    const d = logic.state.pastDraft;
    if (!d) return;
    const sets = d.sets.map((x, j) => (j === i ? { ...x, [key]: text } : x));
    logic.s({ pastDraft: { ...d, sets } });
  };
  const typePast = (i: number, key: 'w' | 'r', text: string) =>
    putPast(i, key, key === 'w' ? text.replace(/[^0-9.]/g, '') : text.replace(/[^0-9]/g, ''));
  const stepPast = (e: Exercise, i: number, key: 'w' | 'r', dir: 1 | -1) => {
    const d = logic.state.pastDraft;
    const cur = d && d.sets[i] ? d.sets[i][key] : '';
    const next = key === 'w' ? stepWeight(cur, dir, weightStep(e)) : String(Math.max(0, (parseInt(cur, 10) || 0) + dir));
    putPast(i, key, next === '0' ? '' : next);
  };
  /** Saves the open exercise's sets as typed, and ticks it off. */
  const savePast = () => {
    const d = logic.state.pastDraft;
    if (!d) return;
    const at = entry(d.id);
    if (!at || at.av.ride) return logic.s({ pastDraft: null });
    const list = exercisesOf(at.av);
    const e = list.find((x) => x.name === d.name);
    if (!e) return logic.s({ pastDraft: null });
    const plan = planSet(e);
    const sets = d.sets.map((x) => typedSet(plan, x.w, x.r));
    const done = (st.done || {})[d.id] || [];
    const names = done.indexOf(d.name) === -1 ? done.concat([d.name]) : done;
    const log = Object.assign({}, (st.setLog || {})[d.id], { [d.name]: sets });
    logic.s({
      pastDraft: null,
      done: Object.assign({}, st.done, { [d.id]: names }),
      setsDone: Object.assign({}, st.setsDone, { [d.id]: Object.assign({}, (st.setsDone || {})[d.id], { [d.name]: sets.length }) }),
      setLog: Object.assign({}, st.setLog, { [d.id]: log }),
      tickUndo: null,
      announce: plural(sets.length, 'set') + ' of ' + d.name + ' saved.',
    });
    logic.saveTicks(d.id, names, completedOf(at, names, list), log);
  };

  /** The set just done in a session, while it's still the last one done and the session isn't finished: its
   * exercise, which set (1 for the first) and what it was logged as (null for a timed set). */
  const justDoneOf = (id: string) => {
    const jd = st.justDone;
    const at = entry(id);
    if (!jd || !at || at.av.ride || isDoneEntry(at.av)) return null;
    const list = exercisesOf(at.av);
    if (!justDoneIn(jd, id, list, (st.setsDone || {})[id] || {})) return null;
    const e = list.find((x) => x.name === jd.name)!;
    const was = timeIn(e) ? null : logOf(id, e.name)[jd.set - 1] || null;
    return { id, e, set: jd.set, was };
  };
  /** "Undo" on the set just done: it's not done after all. The set card opens it again at what it was logged as, its
   * rest stops, and its exercise is unticked if that was its last set. Saved with the ticks, as Done set was. */
  const undoSet = (id: string) => {
    const j = justDoneOf(id);
    const at = entry(id);
    if (!j || !at) return logic.s({ justDone: null });
    const list = exercisesOf(at.av);
    const done = (st.done || {})[id] || [];
    const wasTicked = done.indexOf(j.e.name) !== -1;
    const back = putBackSet(j.e, done, (st.setsDone || {})[id] || {}, logOf(id, j.e.name));
    if (!back) return logic.s({ justDone: null });
    const log = timeIn(j.e) ? undefined : Object.assign({}, (st.setLog || {})[id], { [j.e.name]: back.logged });
    const key = id + '|' + j.e.name;
    const { [key]: _old, ...savedLeft } = st.setSaved || {};
    const what = back.was ? setLabel(back.was) : '';
    const text = 'Set ' + j.set + ' of ' + splitSide(j.e.name).base + (splitSide(j.e.name).side ? ' (' + splitSide(j.e.name).side + ')' : '') + ' put back' + (what ? ', at ' + what : '') + '.';
    logic.s({
      done: wasTicked ? Object.assign({}, st.done, { [id]: back.done }) : st.done,
      setsDone: Object.assign({}, st.setsDone, { [id]: back.sets }),
      ...(log ? { setLog: Object.assign({}, st.setLog, { [id]: log }) } : {}),
      setSaved: back.saved ? Object.assign({}, savedLeft, { [key]: back.saved }) : savedLeft,
      setDraft: null,
      rest: st.rest && st.rest.id === id ? null : st.rest,
      hold: st.hold && st.hold.id === id ? null : st.hold,
      tickUndo: null,
      justDone: null,
      ...noticePatch(text, 'detail'),
    });
    if (wasTicked || (log && logic.model.setLogReady)) logic.saveTicks(id, back.done, completedOf(at, back.done, list), log);
  };

  /** Opens the next set of an exercise to change its weight or reps, starting from where it would be logged. */
  const openDraft = (id: string, e: Exercise) => {
    const start = startOf(id, e);
    logic.s({
      setDraft: {
        id,
        name: e.name,
        w: draftStr(start.w),
        r: draftStr(start.r),
        later: false,
        both: true,
        sets: String(setsIn(e)),
        rest: String(restIn(e)),
        t: timeIn(e) ? String(timeIn(e)) : '',
        more: false,
      },
      pastDraft: null,
    });
  };
  /** Opens a set already done (`set`, 0 for its first) to change its weight or reps, starting from what was logged. */
  const openFix = (id: string, name: string, set: number) => {
    const s0 = logOf(id, name)[set];
    if (!s0) return;
    logic.s({ setDraft: { id, name, set, w: draftStr(s0.w), r: draftStr(s0.r) } });
  };
  /** Saves the set opened by openFix as changed, and saves the log with the ticks. */
  const saveFix = () => {
    const d = logic.state.setDraft;
    if (!d || d.set == null) return;
    const at = entry(d.id);
    const sets = logOf(d.id, d.name);
    const was = sets[d.set];
    if (!at || !was) return logic.s({ setDraft: null });
    // Saved for itself alone stays so: the set after it still starts where it would have.
    const now: LoggedSet = was.only ? { ...typedSet(was, d.w, d.r), only: true } : typedSet(was, d.w, d.r);
    const log = Object.assign({}, (st.setLog || {})[d.id], { [d.name]: sets.map((x, i) => (i === d.set ? now : x)) });
    const names = (st.done || {})[d.id] || [];
    logic.s({
      setLog: Object.assign({}, st.setLog, { [d.id]: log }),
      setDraft: null,
      announce: 'Set ' + (d.set + 1) + ' changed' + (setLabel(now) ? ' to ' + setLabel(now) : '') + '.',
    });
    if (logic.model.setLogReady)
      logic.saveTicks(d.id, names, names.length === exercisesOf(at.av).length || actualMinutes(at.av) > 0, log);
  };
  /** The program's later workouts that have this exercise, for Save set's "Use in later workouts too" (none for a
   * timed set, or a session outside a program). */
  const laterOf = (id: string, e: Exercise) => {
    const at = entry(id);
    if (!at || timeIn(e)) return { count: 0, last: null };
    return laterWorkouts(logic.model.entries, (k) => logic.model.EXV[k] || [], at, e.name, isoOf(new Date()));
  };
  /** The other side of an exercise done one side at a time, while it still has sets to do (for "Same for both
   * sides" in the sheet). */
  const otherSideOf = (id: string, e: Exercise) => {
    const at = entry(id);
    const pair = pairName(e.name);
    if (!at || !pair) return null;
    const o = exercisesOf(at.av).find((x) => x.name === pair);
    if (!o || ((st.done || {})[id] || []).indexOf(o.name) !== -1 || setsDoneOf(id, o.name) >= setsIn(o)) return null;
    return o;
  };
  /** Opens today's done sets of an exercise to fix what was logged (rule 30): from its sheet ("Fix sets already
   * done") or, once it's finished, its pencil in the list. Timed sets aren't logged, so there's nothing to fix. */
  const openLogFix = (id: string, e: Exercise) => {
    const logged = logOf(id, e.name);
    if (!logged.length || timeIn(e)) return;
    logic.s({ pastDraft: { id, name: e.name, fix: true, sets: logged.map((x) => ({ w: draftStr(x.w), r: draftStr(x.r) })) } });
  };
  /** "Save sets" on a finished exercise's done sets: fixes only what was logged, with a notice and Undo. */
  const saveLogFix = () => {
    const pd = logic.state.pastDraft;
    if (!pd || !pd.fix) return;
    const at = entry(pd.id);
    if (!at) return logic.s({ pastDraft: null });
    const { sets: fixedSets, changed } = fixLog(logOf(pd.id, pd.name), pd.sets);
    if (!changed.length) return logic.s({ pastDraft: null });
    const log = Object.assign({}, (st.setLog || {})[pd.id], { [pd.name]: fixedSets });
    const names = (st.done || {})[pd.id] || [];
    const text = fixedNote(pd.name, changed, changed.length === 1 ? setLabel(fixedSets[changed[0] - 1]) : '');
    logic.s({
      setLog: Object.assign({}, st.setLog, { [pd.id]: log }),
      pastDraft: null,
      tickUndo: { key: pd.id, text, prev: undoPrev() },
      announce: text,
    });
    if (logic.model.setLogReady) logic.saveTicks(pd.id, names, completedOf(at, names, exercisesOf(at.av)), log);
  };
  /** Save in the exercise's sheet (rule 28): every set still to do takes the new weight and reps (or time), never one
   * set on its own; sets already done keep their log. Sets and rest change for today; as many sets as are done finishes
   * the exercise. With "Same for both sides", the other side's sets still to do too. With "Use in later workouts too",
   * the program's later workouts take the weight and reps (by as much as they moved from the plan). A notice says what
   * changed, with Undo. */
  const saveNext = () => {
    const d = logic.state.setDraft;
    if (!d || d.set != null) return;
    const at = entry(d.id);
    const list = at ? exercisesOf(at.av) : [];
    const e = list.find((x) => x.name === d.name);
    if (!at || !e) return logic.s({ setDraft: null });
    const timed = !!timeIn(e);
    const now = typedSet(startOf(d.id, e), d.w, d.r);
    const set = setsDoneOf(d.id, d.name) + 1;
    const v = sheetNumbers(e, set - 1, d);
    const other = d.both === false ? null : otherSideOf(d.id, e);
    const saved = Object.assign({}, st.setSaved);
    const live = Object.assign({}, st.liveEx);
    const changes: { name: string; from: LoggedSet; to: LoggedSet }[] = [];
    const doneNow = ((st.done || {})[d.id] || []).slice();
    for (const x of other ? [e, other] : [e]) {
      const key = d.id + '|' + x.name;
      const had = setsDoneOf(d.id, x.name);
      if (!timed) {
        const xs = startOf(d.id, x);
        const to = { w: xs.w == null ? null : now.w, r: xs.r == null ? null : now.r };
        saved[key] = { set: had + 1, ...to, only: false };
        changes.push({ name: x.name, from: planSet(x), to });
      }
      // Never fewer sets than this side has done; as many finishes it.
      const xv = { ...v, sets: Math.max(v.sets, had) };
      live[key] = Object.assign({}, live[key], liveFieldsOf(x, xv));
      if (xv.sets <= had && doneNow.indexOf(x.name) === -1) doneNow.push(x.name);
    }
    const ticked = doneNow.length !== ((st.done || {})[d.id] || []).length;
    // "Fix sets already done", opened in the same sheet: those sets' log too.
    const pd = logic.state.pastDraft;
    const fix = pd && pd.fix && pd.id === d.id && pd.name === d.name && !timed ? fixLog(logOf(d.id, d.name), pd.sets) : null;
    const fixed = !!fix && fix.changed.length > 0;
    const logNow = fixed ? Object.assign({}, (st.setLog || {})[d.id], { [d.name]: fix!.sets }) : (st.setLog || {})[d.id];
    const run = at.av.program ? at.av.program.runId : null;
    const count = !timed && d.later && run ? laterOf(d.id, e).count : 0;
    const later = count > 0 && run ? { runId: run, entryId: at.av.id, changes } : null;
    const label = [
      timed ? v.t + ' sec' : setLabel(now),
      v.rest !== restIn(e) ? (v.rest > 0 ? v.rest + ' sec rest' : 'no rest') : '',
    ]
      .filter(Boolean)
      .join(', ');
    const text =
      changedNote(e.name, v.sets > set - 1 ? set : v.sets + 1, v.sets, label || 'as planned', !!other, count) +
      (fixed ? ' ' + fixedPart(fix!.changed) : '');
    logic.s({
      setSaved: saved,
      liveEx: live,
      setDraft: null,
      pastDraft: null,
      ...(fixed ? { setLog: Object.assign({}, st.setLog, { [d.id]: logNow }) } : {}),
      ...(ticked ? { done: Object.assign({}, st.done, { [d.id]: doneNow }) } : {}),
      tickUndo: { key: d.id, text, prev: undoPrev(), saved: { setSaved: st.setSaved || {}, liveEx: st.liveEx || {}, ticked, fixed, later } },
      announce: text,
    });
    if (ticked || (fixed && logic.model.setLogReady)) logic.saveTicks(d.id, doneNow, completedOf(at, doneNow, list), logNow);
    if (later)
      logic.save(
        // Loaded when used, so the set logic (and its tests) doesn't pull in the database client.
        () => import('@/frontend/data/plannerData').then((db) => db.spreadPlanSets(later.runId, later.entryId, isoOf(new Date()), later.changes)),
      );
  };
  /** The sheet's switches: "Same for both sides" and "Use in later workouts too"; and "Sets and rest" opened. */
  const flagDraft = (key: 'both' | 'later' | 'more', on: boolean) => {
    const d = logic.state.setDraft;
    if (d) logic.s({ setDraft: { ...d, [key]: on } });
  };
  /** A set more or fewer (never fewer than are done, nor under one), 15 seconds more or less rest (never below
   * nothing), or 5 seconds more or less on a timed set (never under 5). */
  const stepMore = (e: Exercise, key: 'sets' | 'rest' | 't', dir: 1 | -1) => {
    const d = logic.state.setDraft;
    if (!d) return;
    const v = sheetNumbers(e, setsDoneOf(d.id, d.name), d);
    const next = key === 'sets' ? v.sets + dir : key === 'rest' ? v.rest + dir * 15 : v.t + dir * 5;
    const fixed = sheetNumbers(e, setsDoneOf(d.id, d.name), { ...d, [key]: String(next) });
    logic.s({ setDraft: { ...d, [key]: String(fixed[key]) } });
  };
  /** Types into the sheet's Sets, Rest or Time box (whole numbers only). */
  const typeMore = (key: 'sets' | 'rest' | 't', text: string) => {
    const d = logic.state.setDraft;
    if (d) logic.s({ setDraft: { ...d, [key]: text.replace(/[^0-9]/g, '') } });
  };
  /** Types into the open set's weight (`w`) or reps (`r`) box. */
  const typeDraft = (key: 'w' | 'r', text: string) => {
    const d = logic.state.setDraft;
    if (d) logic.s({ setDraft: { ...d, [key]: key === 'w' ? text.replace(/[^0-9.]/g, '') : text.replace(/[^0-9]/g, '') } });
  };
  /** A step lighter or heavier (5 lb, or 10 on a machine or cable), or a rep fewer or more. Never below nothing. */
  const stepDraft = (e: Exercise, key: 'w' | 'r', dir: 1 | -1) => {
    const d = logic.state.setDraft;
    if (!d) return;
    const next = key === 'w' ? stepWeight(d.w, dir, weightStep(e)) : String(Math.max(0, (parseInt(d.r, 10) || 0) + dir));
    logic.s({ setDraft: { ...d, [key]: next === '0' ? '' : next } });
  };

  // Paused with the clock, a rest or timed set stays where it was paused.
  const restLeft = restNow ? Math.max(0, Math.ceil((restNow.endsAt - countAt(restNow)) / 1000)) : 0;
  const restNext = restNow ? nextSet(restNow.id, restNow.after) : null;
  // Getting ready, the seconds until its time starts; then its time left (all of it while getting ready).
  const holdLead = holdNow && holdNow.startsAt ? Math.max(0, Math.ceil((holdNow.startsAt - countAt(holdNow)) / 1000)) : 0;
  const holdLeft = holdNow ? Math.min(holdNow.total, Math.max(0, Math.ceil((holdNow.endsAt - countAt(holdNow)) / 1000))) : 0;
  return {
    exercisesOf,
    setsDoneOf,
    nextSet,
    completeSet,
    completeAll,
    completeEvery,
    pastOf,
    openPast,
    typePast,
    stepPast,
    savePast,
    cancelPast: () => logic.s({ pastDraft: null }),
    openLogFix,
    saveLogFix,
    clearAll,
    undoTick,
    justDoneOf,
    undoSet,
    startSet,
    logOf,
    startOf,
    draftOf,
    fixOf,
    openDraft,
    openFix,
    saveFix,
    cancelFix: () => logic.s({ setDraft: null }),
    savedOf,
    baseOf,
    saveNext,
    laterOf,
    otherSideOf,
    flagDraft,
    stepMore,
    typeMore,
    typeDraft,
    stepDraft,
    holdNow,
    holdLead,
    holdLeft,
    holdLabel: formatElapsed(holdLeft),
    /** A longer timed set. */
    addHold: (sec: number) => {
      const h = logic.state.hold;
      if (h) logic.s({ hold: { ...h, endsAt: h.endsAt + sec * 1000, total: h.total + sec }, announce: sec + ' seconds longer.' });
    },
    /** The timed set's time is up: it's done, as "Done set" would do. */
    holdOver: () => {
      const h = logic.state.hold;
      if (!h || h.pausedAt || Date.now() < h.endsAt) return;
      // Gone first, in case it was ticked off meanwhile and there's no set left to count.
      logic.s({ hold: null });
      completeSet(h.id, h.name);
    },
    restNow,
    restLeft,
    restNext,
    /** A longer rest. */
    addRest: (sec: number) => {
      const r = logic.state.rest;
      if (r) logic.s({ rest: { ...r, endsAt: r.endsAt + sec * 1000, total: r.total + sec }, announce: 'Rest ' + sec + ' seconds longer.' });
    },
    skipRest: () => logic.s({ rest: null }),
    /** The rest has run out: it goes, and says what's next. */
    restOver: () => {
      const r = logic.state.rest;
      if (!r || r.pausedAt || Date.now() < r.endsAt) return;
      const n = nextSet(r.id, r.after);
      logic.s({
        rest: null,
        announce: "Rest's over." + (n ? ' Up next: ' + n.e.name + (n.of > 1 ? ', set ' + n.set + ' of ' + n.of : '') + '.' : ''),
      });
    },
    restLabel: formatElapsed(restLeft),
  };
}

// The rest card on a session's page.
export function restVals(ctx: Ctx) {
  const s = setsFor(ctx);
  const r = s.restNow;
  const shown = !!r && ctx.st.screen === 'detail' && r.id === ctx.listKey;
  // A set already done, opened to change.
  const fix = ctx.st.screen === 'detail' ? s.fixOf(ctx.listKey) : null;
  const holdHere = !!s.holdNow && ctx.st.screen === 'detail' && s.holdNow.id === ctx.listKey;
  // The set just done (docs/specs/live-workout.md, rules 21 and 30b): what it was logged as, with Change to fix a slip
  // and Undo to take it back. Under the rest while resting, then at the top of the set card until the next Done set.
  // Not during a timed set's countdown, or while a done set is open to change.
  const jd = ctx.st.screen === 'detail' && !fix && !holdHere ? s.justDoneOf(ctx.listKey) : null;
  const lastSet = (() => {
    if (!jd) return null;
    const resting = shown && !!r && r.id === jd.id;
    const name = jd.e.name;
    const upNext = resting ? (s.restNext ? s.restNext.e.name : '') : (s.nextSet(jd.id, name) || { e: { name: '' } }).e.name;
    const same = upNext === name;
    const value = jd.was ? setLabel(jd.was) : timeIn(jd.e) ? timeIn(jd.e) + ' sec' : '';
    const which = same ? 'set ' + jd.set : name + ' set ' + jd.set;
    // A new best, when this set is this workout's best on the exercise so far: said in place of the plain line.
    const top = resting && jd.was ? bestIn(s.logOf(jd.id, name), ctx.setsExcept(jd.id)[name]) : null;
    const best = top && top.set === jd.set - 1 ? { was: top.was, aria: bestSpoken(top) } : null;
    return {
      resting,
      best,
      label: resting ? (same ? 'Set ' + jd.set + ':' : name + ' set ' + jd.set + ':') : 'Just done, ' + which + ':',
      value,
      // A timed set has nothing to change, only Undo.
      change: jd.was ? () => s.openFix(jd.id, name, jd.set - 1) : null,
      changeAria: 'Change set ' + jd.set + ' of ' + name + (value ? ': ' + value : ''),
      undo: () => s.undoSet(jd.id),
      undoAria: 'Undo set ' + jd.set + ' of ' + name,
    };
  })();
  // That set opened to change: its weight and reps, each with − and + and a box to type in, then Save set.
  const fixSet = (() => {
    if (!fix) return null;
    const at = ctx.logic.model.entries.find((x) => x.av.id === fix.id);
    const e = at ? s.exercisesOf(at.av).find((x) => x.name === fix.name) : null;
    const was = s.logOf(fix.id, fix.name)[fix.set];
    if (!e || !was) return null;
    const step = weightStep(e);
    const typed = typedSet(was, fix.w, fix.r);
    const odd = offPlan(typed, planSet(e));
    return {
      title: e.name + ' · set ' + (fix.set + 1),
      weight:
        was.w != null
          ? {
              value: fix.w,
              onChange: (ev: { target: { value: string } }) => s.typeDraft('w', ev.target.value),
              less: () => s.stepDraft(e, 'w', -1),
              more: () => s.stepDraft(e, 'w', 1),
              lessAria: step + ' lb lighter',
              moreAria: step + ' lb heavier',
            }
          : null,
      reps:
        was.r != null
          ? {
              value: fix.r,
              onChange: (ev: { target: { value: string } }) => s.typeDraft('r', ev.target.value),
              less: () => s.stepDraft(e, 'r', -1),
              more: () => s.stepDraft(e, 'r', 1),
              lessAria: 'One rep fewer',
              moreAria: 'One rep more',
            }
          : null,
      check: odd ? odd + ' Check it’s right before you save.' : '',
      save: s.saveFix,
      cancel: s.cancelFix,
    };
  })();
  return {
    restShown: shown,
    /** Paused with the session's clock: "Rest · Paused" and "Set 2 of 3 · Paused" above the ring. */
    restPaused: !!r && !!r.pausedAt,
    holdPaused: !!s.holdNow && !!s.holdNow.pausedAt,
    lastSet,
    fixSet,
    restLabel: s.restLabel,
    // How much of the rest is left, as the bar drains.
    restPct: r ? Math.round((s.restLeft / Math.max(1, r.total)) * 100) : 0,
    /** Its whole time, for "of 1:30" under the time left, and the seconds left, so its last three can pulse. */
    restTotalLabel: r ? formatElapsed(r.total) : '',
    restSecLeft: s.restLeft,
    restNextName: s.restNext ? s.restNext.e.name : '',
    restNextLine: s.restNext ? s.restNext.line : '',
    restMore: () => s.addRest(30),
    // A timed set counting down on its session's page: its time left, which set of which exercise, and its rest after.
    holdShown: holdHere,
    holdLabel: s.holdLabel,
    /** Getting ready after "Start set": the seconds left before its time starts (0 once it's going). */
    holdLead: s.holdLead,
    holdSecLeft: s.holdLeft,
    /** Its whole time, for "of 0:45" under the time left. */
    holdTotalLabel: s.holdNow ? formatElapsed(s.holdNow.total) : '',
    holdPct: s.holdNow ? Math.round((s.holdLeft / Math.max(1, s.holdNow.total)) * 100) : 0,
    holdSet: (() => {
      const n = s.holdNow ? s.nextSet(s.holdNow.id, s.holdNow.name) : null;
      return n && n.of > 1 ? 'Set ' + n.set + ' of ' + n.of : 'One set';
    })(),
    holdName: s.holdNow ? s.holdNow.name : '',
    holdLine: (() => {
      const n = s.holdNow ? s.nextSet(s.holdNow.id, s.holdNow.name) : null;
      return n ? [timeIn(n.e) + ' sec', restIn(n.e) ? restIn(n.e) + ' sec rest' : ''].filter(Boolean).join(' · ') : '';
    })(),
    holdMore: () => s.addHold(30),
    // Changed your mind during Get ready: the set isn't started, and nothing is counted.
    holdCancel: () => ctx.logic.s({ hold: null, announce: 'Set not started.' }),
    holdDone: () => s.holdNow && s.completeSet(s.holdNow.id, s.holdNow.name),
    holdOver: s.holdOver,
    /** The getting-ready seconds are over and its time starts: said to screen readers. */
    holdGo: () => s.holdNow && ctx.logic.s({ announce: 'Go. ' + s.holdNow.total + ' seconds.' }),
    /** When the timed set's time starts counting, for the page to notice (0 when none, paused, or already going). */
    holdStartsAt: s.holdNow && s.holdNow.startsAt && !s.holdNow.pausedAt ? s.holdNow.startsAt : 0,
    /** When the timed set counting down ends, for the page to notice (0 when none or paused). */
    holdEndsAt: s.holdNow && !s.holdNow.pausedAt ? s.holdNow.endsAt : 0,
    restSkip: s.skipRest,
    restOver: s.restOver,
    /** When the rest counting down ends, for the page to notice (0 when none or paused). */
    restEndsAt: r && !r.pausedAt ? r.endsAt : 0,
  };
}

/** The set card's one big button, in the spot under the set (docs/specs/live-workout.md, rule 10): "Done set", "Start
 * set" for a timed set, or "Resume" when paused. Never two at once. Changing the numbers happens in the exercise's
 * sheet, so this button doesn't change while it's open. */
export type SetCardButton = 'done' | 'start' | 'resume' | null;
export function setCardButton(s: { canDone: boolean; canStart: boolean; canResume: boolean }): SetCardButton {
  if (s.canDone) return 'done';
  if (s.canStart) return 'start';
  if (s.canResume) return 'resume';
  return null;
}
