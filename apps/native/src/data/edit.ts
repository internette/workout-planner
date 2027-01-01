import type { NewWorkout, WorkoutEdit } from '@moonshot/core/types';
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
