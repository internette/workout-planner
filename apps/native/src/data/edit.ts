import type { Exercise, NewWorkout, WorkoutEdit } from '@moonshot/core/types';
import type { WeightChange } from '@moonshot/core/plan/planTargets';
import { api } from '../api';

// Edit's saving (workout editor spec, rules 30–33), through the server route /api/edit, which runs the web editor's own
// saving signed in as the person: how far a change reaches, for Save's question, and the save itself.

type TokenSource = () => Promise<string | null>;

async function post<T>(idToken: TokenSource, body: object): Promise<T | null> {
  try {
    const res = await api(idToken, '/api/edit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** A saved workout's session: how many other sessions it has, and how many of those are still ahead. */
export const sessionScope = (idToken: TokenSource, workoutId: string, entryId: string, todayIso: string) =>
  post<{ others: number; upcoming: number }>(idToken, { do: 'scope', workoutId, entryId, todayIso });

/** A program's session: how many later workouts have a changed weight, and the last one's date. */
export const planScope = (idToken: TokenSource, runId: string, entryId: string, todayIso: string, weights: WeightChange[]) =>
  post<{ count: number; last: string | null }>(idToken, { do: 'planScope', runId, entryId, todayIso, weights });

/** Saves the edit: 'plain' for only the session's own date, 'session' for Only this workout, 'update' for the saved
 * workout or the program's later ones too (with the weights to carry), then any copies to other days. */
export const saveEdit = (
  idToken: TokenSource,
  edit: WorkoutEdit,
  mode: 'plain' | 'session' | 'update',
  todayIso: string,
  plan: { runId: string; weights: WeightChange[] } | null = null,
  copy: { dates: string[]; changes: { name: string; sets: string; weight: string }[] } | null = null,
) => post<{ ok: true }>(idToken, { do: 'save', edit, mode, todayIso, plan, copy });

/** New exercises picked from a photo, saved to the Spellbook as they go into the workout. */
export const saveToSpellbook = (idToken: TokenSource, exercises: object[], todayIso: string) => post<{ ok: true }>(idToken, { do: 'spellbook', exercises, todayIso });

/** A new workout (rules 1–6, 21–22): saved to the Spellbook, and on the calendar on its days unless saved only. It
 * needs a connection, as on the web. Comes back with its session on the first day (if any) and the name it was saved
 * under. */
export const createNew = (idToken: TokenSource, workout: NewWorkout, todayIso: string) =>
  post<{ entryId: string | null; workoutId: string; name: string }>(idToken, { do: 'create', workout, todayIso });

/** The Spellbook's exercise page (spellbook spec, rules 9–11): how many upcoming sessions its workout has. */
export const upcomingOf = (idToken: TokenSource, workoutId: string, todayIso: string) => post<{ count: number }>(idToken, { do: 'upcoming', workoutId, todayIso });

/** An exercise saved on its own: a new one (id null), or an update. Comes back with its id and the name it has. */
export const saveExercise = (idToken: TokenSource, id: string | null, exercise: Exercise, todayIso: string) =>
  post<{ id: string; name: string }>(idToken, { do: 'exercise', id, exercise, todayIso });

/** Deletes an exercise saved on its own. */
export const deleteExercise = (idToken: TokenSource, id: string, todayIso: string) => post<{ ok: true }>(idToken, { do: 'exerciseDelete', id, todayIso });

/** Updates an exercise inside a saved workout, from its page: the workout itself, and its upcoming sessions unless
 * "Also update upcoming sessions" is off. */
export const updateInWorkout = (idToken: TokenSource, workoutId: string, id: string, patch: Exercise, upcoming: boolean, todayIso: string) =>
  post<{ ok: true }>(idToken, {
    do: 'save',
    edit: { entryId: '', workoutId, exercises: { update: [{ id, patch }], removeIds: [], add: [] }, repeatDates: [] },
    mode: 'update',
    todayIso,
    plan: null,
    copy: null,
    upcoming,
  });

/** A saved workout's Delete workout: how many of its sessions are still ahead, for the question's switch. */
export const workoutAhead = (idToken: TokenSource, workoutId: string, todayIso: string) => post<{ ahead: number }>(idToken, { do: 'workoutAhead', workoutId, todayIso });

/** Deletes a saved workout, with its upcoming sessions or without. */
export const deleteWorkout = (idToken: TokenSource, workoutId: string, removeUpcoming: boolean, todayIso: string) =>
  post<{ ok: true } | { gone: true }>(idToken, { do: 'workoutDelete', workoutId, removeUpcoming, todayIso });

/** A built-in workout's Copy: the person's own copy (or theirs of that name), by id. */
export const copyBuiltinWorkout = (idToken: TokenSource, workoutId: string, todayIso: string) =>
  post<{ workoutId: string; created: boolean } | { gone: true }>(idToken, { do: 'copyBuiltin', workoutId, todayIso });

/** A saved workout edited from its page (workout editor spec, rule 32): Update this workout (with its upcoming
 * sessions unless "Also update upcoming sessions" is off) or Save as a new workout. Comes back with the workout's id,
 * and whether it's a new one. */
export const saveWorkout = (idToken: TokenSource, edit: WorkoutEdit, mode: 'update' | 'new', upcoming: boolean, todayIso: string) =>
  post<{ ok: true; workoutId: string; created: boolean }>(idToken, { do: 'save', edit, mode, todayIso, plan: null, copy: null, upcoming });
