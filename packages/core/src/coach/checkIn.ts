// The weekly check-in's suggestions (docs/specs/coach.md, rules 1–7): what Make this change would do to the upcoming
// workouts, worked out before anything is saved, and what the card says afterwards. Pure: the web passes in the
// sessions it read from the database, the phone the ones in its plan (`hitsIn`, `sessionsNamed`, `sessionOnDay`).
//
// An exercise change moves every upcoming session by the same step, measured from the next one: a plan that rises
// week by week keeps rising (40, 45, 50 with "go to 45" becomes 45, 50, 55), so no later week ever goes the wrong way.
import { plural } from '../helpers';
import { nameKey } from '../plan/convert';
import { mondayOf } from '../readiness/rows';
import { sameExercise } from '../sides';
import type { Exercise, Model } from '../types';

export type Kind = 'heavier' | 'lighter' | 'more_reps' | 'longer_hold' | 'move_day' | 'swap' | 'add' | 'lighter_week' | 'keep';
export type Change = {
  weight_lb: number | null;
  reps: number | null;
  sets: number | null;
  hold_seconds: number | null;
  from_date: string | null;
  to_date: string | null;
  new_exercise: string | null;
};
export type Suggestion = { kind: Kind; workout: string | null; exercise: string | null; text: string; change?: Change };
export type CheckIn = { headline: string; summary: string; suggestions: Suggestion[]; createdAt: string; weekStart: string };

/** What each kind is called on the card. */
export const KIND_LABELS: Record<Kind, string> = {
  heavier: 'Go heavier',
  lighter: 'Go lighter',
  more_reps: 'More reps',
  longer_hold: 'Longer hold',
  move_day: 'Move a day',
  swap: 'Swap an exercise',
  add: 'Add an exercise',
  lighter_week: 'Lighter week',
  keep: 'Keep it',
};

/** The suggestions Make this change can save; a swap opens the workout instead, a lighter week its own sheet. */
export const CHANGES: Kind[] = ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day', 'add'];

/** What the card says when a check-in couldn't be had (rule 9 and the rest). */
export const PROBLEMS: Record<string, string> = {
  limit: 'You’ve used today’s coach requests. Try again tomorrow.',
  refused: 'The coach couldn’t write this one. Try again later.',
  busy: 'The coach is busy right now. Try again in a minute.',
  error: 'The coach didn’t answer. Try again in a moment.',
};

/** The fields of an exercise a coach change touches. */
export type ExercisePatch = Partial<Pick<Exercise, 'sets' | 'weight'>>;

/** One upcoming session with the exercise: when, which workout, and the exercise as it is there now. */
export interface Hit {
  entryId: string;
  date: string;
  workoutName: string;
  exercise: Exercise;
}

export type Step = { from: string; to: string; before: string; after: string };
export type Plan =
  | { kind: 'exercise'; exercise: string; before: string; after: string; by: string; steps: Step[]; plan: { entryId: string; patch: ExercisePatch }[]; undo: { entryId: string; patch: ExercisePatch }[]; count: number; dates: string[]; workouts: string[] }
  | { kind: 'move'; workout: string; entryId: string; from: string; to: string }
  | { kind: 'add'; workout: string; exercise: Exercise; before: string; after: string; entryIds: string[]; dates: string[] }
  // `done`: the plan already does what the suggestion says (or there's nothing left to move), so it leaves the card.
  | { kind: 'none'; why: string; short: string; done?: boolean };

const setsOf = (text: string) => {
  const h = text.match(/^(\d+)\s*[×x]\s*(\d+)\s*sec/i);
  if (h) return { sets: Number(h[1]), reps: null as number | null, hold: Number(h[2]) as number | null };
  const m = text.match(/^(\d+)\s*[×x]\s*(\d+)/);
  return m ? { sets: Number(m[1]), reps: Number(m[2]) as number | null, hold: null as number | null } : null;
};
const lbOf = (weight: string) => (/^\d/.test(weight || '') ? parseFloat(weight) : null);
const round = (n: number) => Math.round(n * 10) / 10;

/** How far the suggestion moves things, measured from the next session's exercise; null where it doesn't apply. */
export type Delta = { w?: number; sets?: number; reps?: number; hold?: number };
export function deltaFor(s: Suggestion, ex: Exercise): Delta | null {
  const c = s.change;
  if (!c) return null;
  if (s.kind === 'heavier' || s.kind === 'lighter') {
    const w = lbOf(ex.weight);
    if (c.weight_lb == null || w == null) return null;
    return { w: round(c.weight_lb - w) };
  }
  const cur = setsOf(ex.sets || '');
  if (!cur) return null;
  const sets = c.sets != null ? c.sets - cur.sets : 0;
  if (s.kind === 'more_reps') {
    if (cur.hold != null || cur.reps == null || (c.reps == null && c.sets == null)) return null;
    return { sets, reps: c.reps != null ? c.reps - cur.reps : 0 };
  }
  if (s.kind === 'longer_hold') {
    if (cur.hold == null || c.hold_seconds == null) return null;
    return { sets, hold: c.hold_seconds - cur.hold };
  }
  return null;
}

/** Whether the step goes the way the suggestion says (a "go heavier" that would lower things is no change). */
export function rightWay(kind: Kind, d: Delta): boolean {
  if (kind === 'heavier') return (d.w ?? 0) > 0;
  if (kind === 'lighter') return (d.w ?? 0) < 0;
  if (kind === 'more_reps') return (d.reps ?? 0) >= 0 && (d.sets ?? 0) >= 0 && ((d.reps ?? 0) > 0 || (d.sets ?? 0) > 0);
  if (kind === 'longer_hold') return (d.hold ?? 0) > 0 && (d.sets ?? 0) >= 0;
  return false;
}

/** One session's exercise moved by the step, or null where it doesn't apply (a band, a timed hold for reps). */
export function applyDelta(kind: Kind, d: Delta, ex: Exercise): { patch: ExercisePatch; before: string; after: string } | null {
  if (kind === 'heavier' || kind === 'lighter') {
    const w = lbOf(ex.weight);
    if (w == null) return null;
    const after = Math.max(0, round(w + (d.w ?? 0))) + ' lb';
    return { patch: { weight: after }, before: ex.weight, after };
  }
  const cur = setsOf(ex.sets || '');
  if (!cur) return null;
  const sets = Math.max(1, cur.sets + (d.sets ?? 0));
  if (kind === 'more_reps') {
    if (cur.hold != null || cur.reps == null) return null;
    const after = sets + ' × ' + Math.max(1, cur.reps + (d.reps ?? 0));
    return { patch: { sets: after }, before: ex.sets, after };
  }
  if (kind === 'longer_hold') {
    if (cur.hold == null) return null;
    const after = sets + ' × ' + Math.max(5, cur.hold + (d.hold ?? 0)) + ' sec';
    return { patch: { sets: after }, before: ex.sets, after };
  }
  return null;
}

/** The step in words, for the sheet and the card: "5 lb", "2 reps", "1 set and 2 reps", "15 sec". */
export function stepText(kind: Kind, d: Delta): string {
  const n = (x: number, one: string) => Math.abs(x) + ' ' + one + (Math.abs(x) === 1 ? '' : 's');
  if (kind === 'heavier' || kind === 'lighter') return Math.abs(d.w ?? 0) + ' lb';
  const parts: string[] = [];
  if (d.sets) parts.push(n(d.sets, 'set'));
  if (kind === 'more_reps' && d.reps) parts.push(n(d.reps, 'rep'));
  if (kind === 'longer_hold' && d.hold) parts.push(Math.abs(d.hold) + ' sec');
  return parts.join(' and ');
}

/** An exercise change (go heavier or lighter, more reps, a longer hold) across the upcoming sessions that have it. */
export function exercisePlan(s: Suggestion, hits: Hit[]): Plan {
  if (!s.exercise) return { kind: 'none', why: 'The coach didn’t say which exercise.', short: 'No exercise named' };
  // The step is measured from the next session the suggestion applies to.
  let delta: Delta | null = null;
  for (const h of hits) {
    delta = deltaFor(s, h.exercise);
    if (delta) break;
  }
  if (!hits.length) return { kind: 'none', why: `${s.exercise} isn’t in any of your upcoming workouts.`, short: 'Not in your upcoming workouts' };
  if (!delta || !rightWay(s.kind, delta)) return { kind: 'none', why: `Your upcoming workouts already have ${s.exercise} there.`, short: 'Already in your plan', done: true };
  const plan: { entryId: string; patch: ExercisePatch }[] = [];
  const undo: { entryId: string; patch: ExercisePatch }[] = [];
  const steps: Step[] = [];
  const dates = new Set<string>();
  const workouts = new Set<string>();
  for (const h of hits) {
    const p = applyDelta(s.kind, delta, h.exercise);
    if (!p || p.before === p.after) continue;
    plan.push({ entryId: h.entryId, patch: p.patch });
    undo.push({ entryId: h.entryId, patch: 'weight' in p.patch ? { weight: h.exercise.weight } : { sets: h.exercise.sets } });
    dates.add(h.date);
    workouts.add(h.workoutName);
    const last = steps[steps.length - 1];
    if (last && last.before === p.before && last.after === p.after) last.to = h.date;
    else if (!(last && last.to === h.date && last.before === p.before)) steps.push({ from: h.date, to: h.date, before: p.before, after: p.after });
  }
  if (!plan.length) return { kind: 'none', why: `Your upcoming workouts already have ${s.exercise} there.`, short: 'Already in your plan', done: true };
  return {
    kind: 'exercise',
    exercise: s.exercise,
    before: steps[0].before,
    after: steps[0].after,
    by: stepText(s.kind, delta),
    steps,
    plan,
    undo,
    count: new Set(plan.map((x) => x.entryId)).size,
    dates: [...dates].sort(),
    workouts: [...workouts],
  };
}

/** Move a day: the session of the named workout on the coach's day, if one is still there. `hit` is that session. */
export function movePlan(s: Suggestion, today: string, hit: { entryId: string } | null): Plan {
  const c = s.change;
  if (!s.workout || !c?.from_date || !c.to_date) return { kind: 'none', why: 'The coach didn’t say which day to move.', short: 'No day to move' };
  if (c.to_date < today) return { kind: 'none', why: 'That day has already passed.', short: 'That day has passed' };
  if (!hit) return { kind: 'none', why: `There’s no ${s.workout} left to move on that day.`, short: 'Nothing left to move that day', done: true };
  return { kind: 'move', workout: s.workout, entryId: hit.entryId, from: c.from_date, to: c.to_date };
}

/** The upcoming sessions of a workout, each with how many exercises it has and whether it has the one to add. */
export type NamedSession = { entryId: string; date: string; count: number; has: boolean };

/** An exercise added for a muscle that's getting little work: to every upcoming session of the workout the coach named,
 * at the coach's sets and reps, wherever it isn't there already. `found` is the exercise from the Spellbook. */
export function addPlan(s: Suggestion, sessions: NamedSession[], found: Exercise | null): Plan {
  const name = s.change?.new_exercise;
  if (!s.workout || !name) return { kind: 'none', why: 'The coach didn’t say what to add where.', short: 'Nothing to add' };
  if (!found) return { kind: 'none', why: `${name} isn’t in your Spellbook.`, short: 'Not in your Spellbook' };
  if (!sessions.length) return { kind: 'none', why: `There’s no ${s.workout} left in your plan.`, short: `No ${s.workout} coming up` };
  const open = sessions.filter((x) => !x.has);
  if (!open.length) return { kind: 'none', why: `${s.workout} already has ${name}.`, short: 'Already in your plan', done: true };
  const c = s.change;
  const sets = c?.hold_seconds ? `${c.sets || 3} × ${c.hold_seconds} sec` : c?.reps ? `${c.sets || 3} × ${c.reps}` : found.sets;
  return {
    kind: 'add',
    workout: s.workout,
    exercise: { ...found, sets },
    before: plural(open[0].count, 'exercise'),
    after: plural(open[0].count + 1, 'exercise'),
    entryIds: open.map((x) => x.entryId),
    dates: open.map((x) => x.date),
  };
}

/** The card's button for a change that does something: what one more tap on the sheet will do. `day` writes a date
 * with its weekday ("Thu, Jan 8"). */
export const buttonFor = (p: Plan, day: (iso: string) => string) =>
  p.kind === 'move' ? 'Move to ' + day(p.to) : p.kind === 'exercise' ? 'Change ' + plural(p.count, 'workout') : p.kind === 'add' ? 'Add to ' + plural(p.entryIds.length, 'workout') : '';

/** What a suggestion says once its change is made: "Up 5 lb in 3 workouts", "Changed to 3 × 10 in 2 workouts",
 * "Added Face Pull to 4 workouts", "Moved to Thu, Jan 8". */
export function appliedText(kind: Kind, p: Plan, day: (iso: string) => string): string {
  if (p.kind === 'exercise') return p.steps.length > 1 ? `${kind === 'lighter' ? 'Down' : 'Up'} ${p.by} in ${plural(p.count, 'workout')}` : `Changed to ${p.after} in ${plural(p.count, 'workout')}`;
  if (p.kind === 'add') return `Added ${p.exercise.name} to ${plural(p.entryIds.length, 'workout')}`;
  if (p.kind === 'move') return `Moved to ${day(p.to)}`;
  return '';
}

// From a plan already loaded (the phone's), the same sessions the web reads from the database.

const ahead = (model: Pick<Model, 'entries'>, today: string) => model.entries.filter((x) => x.iso >= today && x.av.s !== 'c').sort((a, b) => a.iso.localeCompare(b.iso));

/** Every upcoming session, not done, whose workout has this exercise (and, if given, is this workout). */
export function hitsIn(model: Pick<Model, 'entries' | 'EXV'>, exercise: string, today: string, workoutName?: string | null): Hit[] {
  const out: Hit[] = [];
  ahead(model, today).forEach((x) => {
    if (workoutName && nameKey(x.av.name) !== nameKey(workoutName)) return;
    (model.EXV[x.av.exKey] || []).filter((e) => sameExercise(e.name, exercise)).forEach((e) => out.push({ entryId: String(x.av.id), date: x.iso, workoutName: x.av.name, exercise: e }));
  });
  return out;
}

/** Every upcoming session of this workout (by name), with how many exercises it has and whether it has `exercise`. */
export function sessionsNamed(model: Pick<Model, 'entries' | 'EXV'>, workoutName: string, today: string, exercise: string): NamedSession[] {
  return ahead(model, today)
    .filter((x) => nameKey(x.av.name) === nameKey(workoutName))
    .map((x) => {
      const list = model.EXV[x.av.exKey] || [];
      return { entryId: String(x.av.id), date: x.iso, count: list.length, has: list.some((e) => sameExercise(e.name, exercise)) };
    });
}

/** The session of this workout on this day that isn't done, if there is one. */
export function sessionOnDay(model: Pick<Model, 'entries'>, workoutName: string, iso: string): { entryId: string } | null {
  const hit = model.entries.find((x) => x.iso === iso && x.av.s !== 'c' && nameKey(x.av.name) === nameKey(workoutName));
  return hit ? { entryId: String(hit.av.id) } : null;
}

/** The next session from today on, not done, with this exercise: where a swap is made (rule 5). */
export function nextWith(model: Pick<Model, 'entries' | 'EXV'>, exercise: string, today: string): { entryId: string; date: string } | null {
  const hit = ahead(model, today).find((x) => (model.EXV[x.av.exKey] || []).some((e) => sameExercise(e.name, exercise)));
  return hit ? { entryId: String(hit.av.id), date: hit.iso } : null;
}

/** Where a swap suggestion opens Edit (coach spec, rule 5): the next upcoming session with the exercise, the coach's
 * pick to search for in Add exercise (none for Open in Edit), and the button's words. Null when no upcoming session
 * has it ("Not in your upcoming workouts"). */
export function swapOpen(
  model: Pick<Model, 'entries' | 'EXV'>,
  s: Pick<Suggestion, 'exercise' | 'change'>,
  today: string,
): { entryId: string; pick: string | null; label: 'Swap in Edit' | 'Open in Edit' } | null {
  const hit = s.exercise ? nextWith(model, s.exercise, today) : null;
  if (!hit) return null;
  const pick = s.change?.new_exercise?.trim() || null;
  return { entryId: hit.entryId, pick, label: pick ? 'Swap in Edit' : 'Open in Edit' };
}

/** An exercise from the Spellbook by its name: your own first, then the built-ins. */
export function spellbookNamed(model: Pick<Model, 'library' | 'builtins'>, name: string): Exercise | null {
  const e = model.library.find((x) => x.name === name) ?? model.builtins.find((x) => x.name === name);
  if (!e) return null;
  const { id: _id, ...rest } = e as Exercise & { id?: unknown };
  return { ...rest, builtin: undefined } as Exercise;
}

/** What Make this change would do, worked out from a plan already loaded (the phone's), as the web works it out from
 * the database. */
export function planIn(model: Pick<Model, 'entries' | 'EXV' | 'library' | 'builtins'>, s: Suggestion, today: string): Plan {
  if (s.kind === 'move_day') {
    const c = s.change;
    const hit = s.workout && c?.from_date && c.to_date && c.to_date >= today ? sessionOnDay(model, s.workout, c.from_date) : null;
    return movePlan(s, today, hit);
  }
  if (s.kind === 'add') {
    const name = s.change?.new_exercise;
    if (!s.workout || !name) return addPlan(s, [], null);
    return addPlan(s, sessionsNamed(model, s.workout, today, name), spellbookNamed(model, name));
  }
  if (!s.exercise) return exercisePlan(s, []);
  return exercisePlan(s, hitsIn(model, s.exercise, today, s.workout));
}

/** A lighter week taken (kept as coach_checkins rows of kind "lighter_week"). */
export type LighterMark = { id?: string | number; from: string; to: string };

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
};

/** The two weeks a lighter week can be (rule 18): the rest of this week (today to Sunday) and next week. */
export function lighterChoices(today: string): { rest: { from: string; to: string }; next: { from: string; to: string } } {
  const monday = mondayOf(today);
  return { rest: { from: today, to: addDays(monday, 6) }, next: { from: addDays(monday, 7), to: addDays(monday, 13) } };
}

/** Whether a lighter week suggestion's week (its start, or next week's Monday) is already a lighter week. */
export function lighterTaken(marks: LighterMark[], s: Suggestion, today: string): boolean {
  const iso = s.change?.from_date || addDays(mondayOf(today), 7);
  return marks.some((k) => k.from <= iso && iso <= k.to);
}

/** What Undo needs to put a change back. */
export type Undo =
  | { kind: 'exercise'; exercise: string; patches: { entryId: string; patch: ExercisePatch }[] }
  | { kind: 'move'; entryId: string; from: string }
  | { kind: 'add'; exercise: string; entryIds: string[] }
  | { kind: 'lighter'; markId: string | null; patches: { entryId: string; patches: Record<string, ExercisePatch> }[] };

/** What the phone sends the server to make a change (coach spec, rules 5 and 6), and what Undo needs afterwards. Null
 * for a plan that changes nothing. */
export function changeRequest(p: Plan, todayIso: string): { body: object; undo: Undo } | null {
  if (p.kind === 'exercise') return { body: { do: 'patch', exercise: p.exercise, plan: p.plan, todayIso }, undo: { kind: 'exercise', exercise: p.exercise, patches: p.undo } };
  if (p.kind === 'add') return { body: { do: 'add', exercise: p.exercise.name, sets: p.exercise.sets, entryIds: p.entryIds, todayIso }, undo: { kind: 'add', exercise: p.exercise.name, entryIds: p.entryIds } };
  if (p.kind === 'move') return { body: { do: 'move', entryId: p.entryId, to: p.to }, undo: { kind: 'move', entryId: p.entryId, from: p.from } };
  return null;
}

/** What the phone sends the server to undo a change. */
export function undoRequest(u: Undo, todayIso: string): object {
  if (u.kind === 'exercise') return { do: 'patch', exercise: u.exercise, plan: u.patches, todayIso };
  if (u.kind === 'add') return { do: 'remove', exercise: u.exercise, entryIds: u.entryIds, todayIso };
  if (u.kind === 'lighter') return { do: 'unlighter', undo: u.patches, markId: u.markId, todayIso };
  return { do: 'move', entryId: u.entryId, to: u.from };
}
