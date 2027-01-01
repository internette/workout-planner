import { exLine, isTimed, plural, splitSetsReps } from '../helpers';
import { pairName, splitSide } from '../sides';
import type { Exercise, LoggedSet } from '../types';
import { planSet, setLabel, startSet as startFrom, typedSet } from './setLog';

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
