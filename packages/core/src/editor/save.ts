// Saving an edit to a workout on the calendar (docs/specs/workout-editor.md, rules 30–33): what changed, put the way
// the saving code takes it, and the question Save asks about how far it goes. The web's editor and the phone's Edit
// both word the question from here; the phone also builds its edit here.

import type { Exercise, WorkoutEdit } from '../types';
import { monDay, plural } from '../helpers';
import { splitSide } from '../sides';
import { weightStep, type WeightChange } from '../plan/planTargets';
import { editedMinutes } from './length';

/** The fields of an exercise an edit can change. */
const FIELDS = ['name', 'sets', 'weight', 'band', 'rest', 'i', 'areas', 'equipment', 'muscles'] as const;

/** An exercise as a workout holds it: what it's made of, without its id or where it came from (as exerciseDraft's
 * plainExercise, typed). */
const plainExercise = (e: Exercise): Exercise => ({
  name: e.name,
  sets: e.sets,
  weight: e.weight,
  ...(e.band !== undefined ? { band: e.band } : {}),
  rest: e.rest,
  i: e.i,
  areas: e.areas || [],
  ...(e.equipment !== undefined ? { equipment: e.equipment } : {}),
  ...(e.muscles !== undefined ? { muscles: e.muscles } : {}),
});

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');

/** Each field of `now` that differs from `was`, as a patch (empty when nothing changed). */
export function exercisePatch(was: Exercise, now: Exercise): Partial<Exercise> {
  const patch: Record<string, unknown> = {};
  for (const f of FIELDS) {
    if (now[f] === undefined) continue;
    if (!same(was[f], now[f])) patch[f] = now[f];
  }
  return patch as Partial<Exercise>;
}

export interface EditInput {
  entryId: string;
  workoutId: string;
  /** The workout's exercises as saved, each with its id. */
  before: Exercise[];
  /** The list as Edit shows it now: saved ones keep their id, added ones have none. */
  now: Exercise[];
  /** The workout's length in minutes before the edit, and whether it's a warm-up, stretch or yoga flow. */
  minutes: number;
  quick: boolean;
  /** A new date for this session, when it moved. */
  moveTo?: string;
  /** The workout's name and notes as they were, and as typed in Edit. */
  name?: { was: string; now: string };
  notes?: { was: string; now: string };
  /** Its kind (a plain workout, a stretch or yoga) and whether it's a warm-up, as saved and as picked in Edit, and which
   * of those the database can hold yet (rules 2–3). */
  kind?: KindInput;
}

export type WorkoutKind = 'main' | 'stretch' | 'yoga';
export interface KindInput {
  saved: { kind: WorkoutKind; warmup: boolean };
  now: { kind: WorkoutKind; warmup: boolean };
  ready: { warmup: boolean; stretch: boolean; yoga: boolean };
}

/** What a change of kind or warm-up sends, and what it does to the length: a warm-up, a stretch or a yoga flow gets a
 * fresh estimate from its exercises (they're quick ones), as does one that stopped being one (rule 15). */
export function kindChange(k: KindInput) {
  const kindShown = k.ready.stretch || k.ready.yoga;
  const kindChanged = kindShown && k.now.kind !== k.saved.kind;
  const warmupChanged = k.ready.warmup && k.now.warmup !== k.saved.warmup;
  const quick = (k.ready.warmup && k.now.warmup) || k.now.kind !== 'main';
  return {
    fields: {
      ...(warmupChanged ? { warmup: k.now.warmup } : {}),
      ...(kindChanged && k.ready.stretch ? { stretch: k.now.kind === 'stretch' } : {}),
      ...(kindChanged && k.ready.yoga ? { yoga: k.now.kind === 'yoga' } : {}),
    },
    changed: kindChanged || warmupChanged,
    fresh: kindChanged || warmupChanged || quick,
    quick,
  };
}

/** The edit that turns `before` into `now`: changed fields, exercises taken out and added, the new order, and the
 * length when the exercises or their sets changed (rule 15). */
export function editOf(o: EditInput): WorkoutEdit {
  const kept = o.now.filter((e) => e.id && o.before.some((b) => b.id === e.id));
  const update = kept
    .map((e) => ({ id: e.id as string, patch: exercisePatch(o.before.find((b) => b.id === e.id) as Exercise, e) }))
    .filter((u) => Object.keys(u.patch).length > 0);
  const removeIds = o.before.filter((b) => b.id && !o.now.some((e) => e.id === b.id)).map((b) => b.id as string);
  const added = o.now.filter((e) => !e.id || !o.before.some((b) => b.id === e.id));
  // Saved ones stay in their old order and added ones go after them, unless the list was moved around.
  const natural = o.before
    .filter((b) => kept.some((e) => e.id === b.id))
    .map((b) => (kept.find((e) => e.id === b.id) as Exercise).name)
    .concat(added.map((e) => e.name));
  const order = o.now.map((e) => e.name);
  const reordered = order.join('\n') !== natural.join('\n');
  const k = o.kind ? kindChange(o.kind) : null;
  const lengthChanged = added.length > 0 || removeIds.length > 0 || update.some((u) => u.patch.sets !== undefined || u.patch.rest !== undefined) || !!k?.changed;
  const minutes = editedMinutes({ before: o.before, now: o.now, baseMin: o.minutes, fresh: k ? k.fresh : o.quick, quick: k ? k.quick : o.quick });
  return {
    entryId: o.entryId,
    workoutId: o.workoutId,
    moveTo: o.moveTo,
    ...(o.name && o.name.now.trim() && o.name.now.trim() !== o.name.was ? { name: o.name.now.trim() } : {}),
    ...(o.notes && o.notes.now !== o.notes.was ? { notes: o.notes.now } : {}),
    exercises: {
      update,
      removeIds,
      add: added.map(plainExercise),
      order: reordered ? order : undefined,
    },
    repeatDates: [],
    ...(k ? k.fields : {}),
    durationMinutes: lengthChanged && minutes !== o.minutes ? minutes : undefined,
  };
}

/** Whether an edit changes the workout itself (so Save asks how far it goes), rather than only this session's date
 * (rule 30). */
export const changesWorkout = (e: WorkoutEdit) =>
  e.name !== undefined ||
  e.icon !== undefined ||
  e.iconColor !== undefined ||
  e.notes !== undefined ||
  !!e.ride ||
  e.exercises.update.length > 0 ||
  e.exercises.removeIds.length > 0 ||
  e.exercises.add.length > 0 ||
  !!e.exercises.order ||
  e.warmup !== undefined ||
  e.stretch !== undefined ||
  e.yoga !== undefined;

/** The weights changed in a program's session, for carrying to its later workouts (rule 31). */
export const weightChanges = (before: Exercise[], now: Exercise[]): WeightChange[] =>
  now
    .map((e) => ({ e, was: before.find((b) => b.id && b.id === e.id) }))
    .filter(({ e, was }) => was && (e.weight || '') !== (was.weight || ''))
    .map(({ e, was }) => ({ name: e.name, weight: e.weight || '', from: (was as Exercise).weight || '' }));

/** Whether a program session's edit changes anything but weights (those go by as much; the rest to its later
 * sessions). */
export const otherThanWeight = (e: WorkoutEdit) =>
  changesWorkout({ ...e, exercises: { ...e.exercises, update: e.exercises.update.filter((u) => Object.keys(u.patch).some((f) => f !== 'weight')) } });

export interface SaveChoice {
  value: 'new' | 'update';
  title: string;
  description: string;
}
export interface SaveQuestion {
  body: string;
  options: SaveChoice[];
  choice: 'new' | 'update';
}

/** Save's question for a session of a saved workout (rule 30). `upcoming` counts its other sessions still ahead. */
export function sessionQuestion(workoutName: string, others: number, upcoming: number): SaveQuestion {
  return {
    body: others ? '“' + workoutName + '” has ' + plural(others, 'other session') + '.' : '“' + workoutName + '” is also saved in your Spellbook.',
    choice: 'new',
    options: [
      {
        value: 'new',
        title: 'Only this workout',
        description: others ? 'The saved workout and its other sessions stay as they are.' : 'The saved workout stays as it is.',
      },
      {
        value: 'update',
        title: 'This one and the saved workout',
        description: others
          ? (upcoming ? 'Also changes the ' + plural(upcoming, 'upcoming session') + '. ' : '') + 'Past and completed sessions keep the old version.'
          : 'Changes “' + workoutName + '” in your Spellbook too.',
      },
    ],
  };
}

/** Save's question for a session of a program's run (rule 31). `scope` is how many later workouts have a changed
 * weight, and the last one's date (null when it couldn't be counted or nothing's weight changed). */
export function planQuestion(o: {
  workoutName: string;
  planName: string;
  weights: WeightChange[];
  scope: { count: number; last: string | null } | null;
  otherChange: boolean;
}): SaveQuestion {
  const { workoutName, weights, scope, otherChange } = o;
  const names = weights.map((w) => splitSide(w.name).base).filter((n, i, a) => a.indexOf(n) === i);
  const one = weights.length === 1 || names.length === 1;
  // "goes up 5 lb": each later week moves by as much, so a heavier week stays heavier.
  const by = weights.length ? weightStep(weights[0]) : null;
  const moves = by && by.step ? ' goes ' + (by.step > 0 ? 'up ' : 'down ') + Math.abs(by.step) + ' ' + by.unit : ' goes to ' + (weights[0] ? weights[0].weight : '');
  const has = (n: number, them: string) => ' that ' + (n === 1 ? 'has' : 'have') + ' ' + them;
  const later =
    scope && scope.count
      ? (one
          ? names[0] + moves + ' in the ' + plural(scope.count, 'later workout') + has(scope.count, 'it')
          : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + ' each move by as much as you changed them in the ' +
            plural(scope.count, 'later workout') + has(scope.count, 'them')) +
        (scope.last ? ', through ' + monDay(new Date(scope.last + 'T00:00')) : '') +
        '.'
      : '';
  const description = later
    ? later + (otherChange ? ' Your other changes go to the later “' + workoutName + '” sessions.' : '') + ' Done workouts keep ' + (otherChange ? 'the old version.' : 'their weights.')
    : 'Changes the later “' + workoutName + '” sessions too. Done ones keep the old version.';
  return {
    body: '“' + workoutName + '” is part of ' + o.planName + '.',
    choice: scope && scope.count ? 'update' : 'new',
    options: [
      { value: 'new', title: 'Only this workout', description: 'The rest of the plan stays as it is.' },
      { value: 'update', title: 'This workout and later ones', description },
    ],
  };
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Rule 6: names are unique among saved workouts, ignoring case. What the name field says when the name typed for this
 * workout is another's, else ''. */
export function nameTaken(workouts: { id: string; name: string }[], typed: string, was: string, workoutId: string) {
  if (!typed.trim() || sameName(typed, was)) return '';
  const other = workouts.find((w) => sameName(w.name, typed) && w.id !== workoutId);
  return other ? 'You already have a workout called “' + other.name + '”. Give this one another name.' : '';
}
