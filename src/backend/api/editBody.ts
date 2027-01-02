// What the phone's Edit sends (docs/specs/workout-editor.md, rules 30–33): how far a change would reach (the counts
// Save's question shows), and the edit itself with the choice picked. Anything else is turned away before it reaches
// the database.

import type { Exercise, NewWorkout, WorkoutEdit } from '@moonshot/core/types';
import type { WeightChange } from '@moonshot/core/plan/planTargets';

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const short = (v: unknown, n: number): v is string => typeof v === 'string' && v.length <= n;
const named = (v: unknown): v is string => short(v, 120) && (v as string).trim().length > 0;
const words = (v: unknown, n: number, each = 60) => Array.isArray(v) && v.length <= n && v.every((x) => short(x, each));
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const figure = (v: unknown, n = 12) => typeof v === 'string' && v.length <= n && /^[0-9.]*$/.test(v);
const mins = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 6000;
/** A ride's or run's plan (its distance, climb, effort and length), or null when it doesn't look like one. */
const ridePlanOf = (r: any) =>
  plain(r) && figure(r.dist) && figure(r.elev) && named(r.zone) && mins(r.minutes) && (r.run === undefined || typeof r.run === 'boolean')
    ? { dist: r.dist as string, elev: r.elev as string, zone: (r.zone as string).trim(), minutes: r.minutes as number, ...(r.run !== undefined ? { run: r.run as boolean } : {}) }
    : null;
/** What was ridden or run on the session, or null. */
const actualOf = (a: any) => (plain(a) && figure(a.dist) && figure(a.elev) && mins(a.minutes) ? { dist: a.dist as string, elev: a.elev as string, minutes: a.minutes as number } : null);

export type EditAsk =
  | { do: 'scope'; workoutId: string; entryId: string; todayIso: string }
  | { do: 'planScope'; runId: string; entryId: string; todayIso: string; weights: WeightChange[] }
  | {
      do: 'save';
      edit: WorkoutEdit;
      /** 'plain': nothing but the session's own date (no question); 'session': Only this workout; 'update': the saved
       * workout or the program's later ones too; 'new': Save as a new workout, for the saved workout itself only. */
      mode: 'plain' | 'session' | 'update' | 'new';
      todayIso: string;
      /** A program session's weights, carried by as much to its later workouts. */
      plan: { runId: string; weights: WeightChange[] } | null;
      /** Copy to other days: the dates, and the numbers to use when copying with what you did (rule 24). */
      copy: { dates: string[]; changes: { name: string; sets: string; weight: string }[] } | null;
      /** Updating a saved workout: its upcoming sessions too ("Also update upcoming sessions"). On unless turned off. */
      upcoming?: boolean;
    }
  /** The Spellbook's exercise page (spellbook spec, rules 9–11): how many upcoming sessions its workout has, for
   * Save's question. */
  | { do: 'upcoming'; workoutId: string; todayIso: string }
  /** An exercise saved on its own: a new one (New exercise, a copy, or Save as a new exercise), or an update. */
  | { do: 'exercise'; id: string | null; exercise: Exercise; todayIso: string }
  /** Deleting an exercise saved on its own. */
  | { do: 'exerciseDelete'; id: string; todayIso: string }
  /** New exercises picked from a photo, saved to the Spellbook as they go into the workout (rule 20). */
  | { do: 'spellbook'; exercises: Exercise[]; todayIso: string }
  /** A new workout (rules 1–6, 21–22): saved to the Spellbook, and on the calendar on its days (repeating weekly on
   * its weekdays) unless saved only. A lift, a stretch or yoga, or a ride or run with its plan. */
  | { do: 'create'; workout: NewWorkout; todayIso: string }
  /** A saved workout's Delete workout (spellbook spec, rule 18): how many of its sessions are still ahead, for the
   * question's switch; then deleting it, with its upcoming sessions or without. */
  | { do: 'workoutAhead'; workoutId: string; todayIso: string }
  | { do: 'workoutDelete'; workoutId: string; removeUpcoming: boolean; todayIso: string }
  /** A built-in workout's Copy (spellbook spec, rule 17): copied into the person's own workouts, or theirs of that
   * name when they have one. */
  | { do: 'copyBuiltin'; workoutId: string; todayIso: string };

/** One exercise's fields, as an edit sends them: only those an exercise has, each the right shape. */
function exerciseFields(p: unknown, whole: boolean): Partial<Exercise> | null {
  if (!plain(p)) return null;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(p)) {
    const v = p[k];
    switch (k) {
      case 'name':
        if (!named(v)) return null;
        break;
      case 'sets':
      case 'weight':
      case 'band':
      case 'rest':
      case 'i':
        if (!short(v, 40)) return null;
        break;
      case 'areas':
        if (!words(v, 20)) return null;
        break;
      case 'equipment':
      case 'muscles':
        if (v !== null && !words(v, 40)) return null;
        break;
      default:
        continue; // its id, or where it came from: not saved
    }
    out[k] = Array.isArray(v) ? [...v] : v;
  }
  if (whole && (!named(out.name) || typeof out.sets !== 'string' || typeof out.weight !== 'string' || typeof out.rest !== 'string')) return null;
  if (whole) return { i: '', areas: [], ...out } as Exercise;
  return Object.keys(out).length ? (out as Partial<Exercise>) : null;
}

function weightsOf(v: unknown): WeightChange[] | null {
  if (!Array.isArray(v) || v.length > 60) return null;
  const out = v.map((w: any) => (w && named(w.name) && short(w.weight, 40) && (w.from === undefined || short(w.from, 40)) ? { name: w.name, weight: w.weight, ...(w.from !== undefined ? { from: w.from } : {}) } : null));
  return out.every(Boolean) ? (out as WeightChange[]) : null;
}

/** The edit: its exercises checked one by one, a new name or notes, its icon, a change of kind or warm-up, Repeat
 * weekly's dates and weekdays, and a ride's plan or what was ridden. */
function editOf(e: any): WorkoutEdit | null {
  // No session (entryId '') for an edit made from the Spellbook's exercise page, to the saved workout itself.
  if (!e || typeof e !== 'object' || Array.isArray(e) || !(isId(e.entryId) || e.entryId === '') || !isId(e.workoutId)) return null;
  if (e.moveTo !== undefined && !isIso(e.moveTo)) return null;
  if (e.name !== undefined && !named(e.name)) return null;
  if (e.notes !== undefined && !short(e.notes, 2000)) return null;
  for (const f of ['warmup', 'stretch', 'yoga']) if (e[f] !== undefined && typeof e[f] !== 'boolean') return null;
  const x = e.exercises;
  if (!x || typeof x !== 'object' || Array.isArray(x) || !Array.isArray(x.update) || !Array.isArray(x.removeIds) || !Array.isArray(x.add)) return null;
  if (x.update.length > 60 || x.removeIds.length > 60 || x.add.length > 60) return null;
  const update = x.update.map((u: any) => (u && isId(u.id) ? { id: u.id, patch: exerciseFields(u.patch, false) } : null));
  if (update.some((u: any) => !u || !u.patch)) return null;
  if (!x.removeIds.every(isId)) return null;
  const add = x.add.map((a: unknown) => exerciseFields(a, true));
  if (add.some((a: unknown) => !a)) return null;
  if (x.order !== undefined && (!Array.isArray(x.order) || x.order.length > 80 || !x.order.every(named))) return null;
  const minutes: any = e.durationMinutes;
  if (minutes !== undefined && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)) return null;
  const dates = e.repeatDates ?? [];
  const days = e.repeatDays ?? [];
  if (!Array.isArray(dates) || dates.length > 100 || !dates.every(isIso)) return null;
  if (!Array.isArray(days) || days.length > 7 || !days.every((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)) return null;
  if (days.length && !dates.length) return null;
  // The workout's icon and its color (rule 1), a ride's plan, and what was ridden (rule 30).
  if (e.icon !== undefined && !(e.icon === null || short(e.icon, 40))) return null;
  if (e.iconColor !== undefined && !(e.iconColor === null || short(e.iconColor, 40))) return null;
  const ride = e.ride == null ? null : ridePlanOf(e.ride);
  if (e.ride != null && !ride) return null;
  const actual = e.actual == null ? null : actualOf(e.actual);
  if (e.actual != null && !actual) return null;
  return {
    entryId: e.entryId,
    workoutId: e.workoutId,
    ...(e.moveTo !== undefined ? { moveTo: e.moveTo } : {}),
    ...(e.name !== undefined ? { name: e.name.trim() } : {}),
    ...(e.notes !== undefined ? { notes: e.notes } : {}),
    ...(e.warmup !== undefined ? { warmup: e.warmup } : {}),
    ...(e.stretch !== undefined ? { stretch: e.stretch } : {}),
    ...(e.yoga !== undefined ? { yoga: e.yoga } : {}),
    exercises: { update, removeIds: [...x.removeIds], add: add as Exercise[], ...(x.order ? { order: [...x.order] } : {}) },
    repeatDates: [...new Set<string>(dates)].sort(),
    ...(days.length ? { repeatDays: [...new Set<number>(days)].sort((a, b) => a - b) } : {}),
    ...(minutes !== undefined ? { durationMinutes: minutes } : {}),
    ...(e.icon !== undefined ? { icon: e.icon } : {}),
    ...(e.iconColor !== undefined ? { iconColor: e.iconColor } : {}),
    ...(ride ? { ride } : {}),
    ...(actual ? { actual } : {}),
  };
}

/** A new workout as the phone sends it: each field the right shape, its exercises checked one by one. */
function newWorkoutOf(w: any): NewWorkout | null {
  if (!w || typeof w !== 'object' || Array.isArray(w) || !named(w.name) || typeof w.isRide !== 'boolean') return null;
  // A ride or run has its plan and no exercises; anything else has exercises and no plan.
  const ride = w.isRide ? ridePlanOf({ ...w.ride, minutes: 0 }) : null;
  if (w.isRide ? !ride || w.stretch || w.yoga || w.warmup : w.ride != null) return null;
  if (!Array.isArray(w.exercises) || (w.isRide ? w.exercises.length > 0 : !w.exercises.length) || w.exercises.length > 60) return null;
  const exercises = w.exercises.map((e: unknown) => exerciseFields(e, true));
  if (exercises.some((e: unknown) => !e)) return null;
  if (!Array.isArray(w.dates) || w.dates.length > 100 || !w.dates.every(isIso)) return null;
  const days = w.repeatDays;
  if (!Array.isArray(days) || days.length > 7 || !days.every((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)) return null;
  if (days.length && !w.dates.length) return null;
  const minutes = w.durationMinutes;
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > (w.isRide ? 6000 : 600)) return null;
  if (!(w.icon === null || short(w.icon, 40)) || !(w.iconColor === null || short(w.iconColor, 40))) return null;
  if (!short(w.notes, 2000)) return null;
  for (const f of ['done', 'warmup', 'stretch', 'yoga']) if (w[f] !== undefined && typeof w[f] !== 'boolean') return null;
  if (w.stretch && w.yoga) return null;
  return {
    name: w.name.trim(),
    isRide: !!w.isRide,
    durationMinutes: minutes,
    ride: ride ? { dist: ride.dist, elev: ride.elev, zone: ride.zone, ...(ride.run !== undefined ? { run: ride.run } : {}) } : null,
    icon: w.icon,
    iconColor: w.iconColor,
    exercises: exercises as Exercise[],
    dates: [...new Set<string>(w.dates)].sort(),
    repeatDays: [...new Set<number>(days)].sort((a, b) => a - b),
    notes: w.notes,
    ...(w.done ? { done: true } : {}),
    ...(w.warmup ? { warmup: true } : {}),
    ...(w.stretch ? { stretch: true } : {}),
    ...(w.yoga ? { yoga: true } : {}),
  };
}

export function readEdit(b: any): EditAsk | null {
  if (!b || typeof b.do !== 'string' || !isIso(b.todayIso)) return null;
  switch (b.do) {
    case 'scope':
      return isId(b.workoutId) && isId(b.entryId) ? { do: 'scope', workoutId: b.workoutId, entryId: b.entryId, todayIso: b.todayIso } : null;
    case 'planScope': {
      const weights = weightsOf(b.weights);
      return isId(b.runId) && isId(b.entryId) && weights && weights.length
        ? { do: 'planScope', runId: b.runId, entryId: b.entryId, todayIso: b.todayIso, weights }
        : null;
    }
    case 'save': {
      const edit = editOf(b.edit);
      if (!edit || (b.mode !== 'plain' && b.mode !== 'session' && b.mode !== 'update' && b.mode !== 'new')) return null;
      // Save as a new workout (workout editor spec, rule 32) is only for the saved workout itself, with no session.
      if (b.mode === 'new' && edit.entryId) return null;
      if (!edit.entryId && ((b.mode !== 'update' && b.mode !== 'new') || b.plan != null || b.copy != null)) return null;
      let plan: { runId: string; weights: WeightChange[] } | null = null;
      if (b.plan != null) {
        const weights = weightsOf(b.plan.weights);
        if (!isId(b.plan.runId) || !weights || b.mode !== 'update') return null;
        plan = { runId: b.plan.runId, weights };
      }
      let copy: { dates: string[]; changes: { name: string; sets: string; weight: string }[] } | null = null;
      if (b.copy != null) {
        const c = b.copy;
        if (!c || !Array.isArray(c.dates) || !c.dates.length || c.dates.length > 60 || !c.dates.every(isIso)) return null;
        const changes = Array.isArray(c.changes) && c.changes.length <= 60 ? c.changes : null;
        if (!changes || !changes.every((x: any) => x && named(x.name) && short(x.sets, 40) && short(x.weight, 40))) return null;
        copy = { dates: [...new Set<string>(c.dates)], changes: changes.map((x: any) => ({ name: x.name, sets: x.sets, weight: x.weight })) };
      }
      if (b.upcoming !== undefined && typeof b.upcoming !== 'boolean') return null;
      return { do: 'save', edit, mode: b.mode, todayIso: b.todayIso, plan, copy, ...(b.upcoming === false ? { upcoming: false } : {}) };
    }
    case 'spellbook': {
      if (!Array.isArray(b.exercises) || !b.exercises.length || b.exercises.length > 20) return null;
      const exercises = b.exercises.map((e: unknown) => exerciseFields(e, true));
      return exercises.every(Boolean) ? { do: 'spellbook', exercises: exercises as Exercise[], todayIso: b.todayIso } : null;
    }
    case 'upcoming':
      return isId(b.workoutId) ? { do: 'upcoming', workoutId: b.workoutId, todayIso: b.todayIso } : null;
    case 'exercise': {
      if (b.id !== null && !isId(b.id)) return null;
      const exercise = exerciseFields(b.exercise, true);
      return exercise ? { do: 'exercise', id: b.id, exercise: exercise as Exercise, todayIso: b.todayIso } : null;
    }
    case 'exerciseDelete':
      return isId(b.id) ? { do: 'exerciseDelete', id: b.id, todayIso: b.todayIso } : null;
    case 'create': {
      const workout = newWorkoutOf(b.workout);
      return workout ? { do: 'create', workout, todayIso: b.todayIso } : null;
    }
    case 'workoutAhead':
      return isId(b.workoutId) ? { do: 'workoutAhead', workoutId: b.workoutId, todayIso: b.todayIso } : null;
    case 'workoutDelete':
      return isId(b.workoutId) && typeof b.removeUpcoming === 'boolean'
        ? { do: 'workoutDelete', workoutId: b.workoutId, removeUpcoming: b.removeUpcoming, todayIso: b.todayIso }
        : null;
    case 'copyBuiltin':
      return isId(b.workoutId) ? { do: 'copyBuiltin', workoutId: b.workoutId, todayIso: b.todayIso } : null;
  }
  return null;
}
