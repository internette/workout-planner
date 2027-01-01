// Swapping exercises in one session mid-workout (a machine taken): the session gets the list it now has, on a copy of
// its workout of its own, so the saved workout, the program and every other session stay as they are.

import { supabase } from '../supabase';
import type { Exercise } from '@moonshot/core/types';
import { ok, workoutById, insertExercises } from './db';

/**
 * Gives a session exactly these exercises, in this order. The whole list is written each time, so saving the latest one
 * again (a swap made offline, saved when the connection is back) is always right. A session already on a copy of its
 * own has that copy's exercises replaced; otherwise it moves onto a new archived copy of its workout, as "Only this
 * session" does in Edit.
 */
export async function setSessionExercises(entryId: string, list: Exercise[]) {
  const [entry]: any[] = await ok(supabase.from('plan_entries').select('id, workout_id').eq('id', entryId));
  if (!entry) throw new Error('That workout is no longer on your calendar.');
  const w = await workoutById(entry.workout_id);
  if (!w) throw new Error('That workout is no longer on your calendar.');
  const sharers: any[] = await ok(supabase.from('plan_entries').select('id').eq('workout_id', w.id));
  if (w.archived && sharers.every((r) => r.id === entryId)) {
    await ok(supabase.from('workout_exercises').delete().eq('workout_id', w.id));
    await insertExercises(w.id, list, 0);
    return;
  }
  const { id: _id, created_at: _created, ...rest } = w;
  // Remembers the workout it came from (once the source_workout_id migration has run), like Edit's copies.
  const lineage = 'source_workout_id' in w ? { source_workout_id: w.source_workout_id || w.id } : {};
  const [copy]: any[] = await ok(
    supabase.from('workouts').insert({ ...rest, ...lineage, archived: true, repeat_enabled: false }).select('id'),
  );
  await insertExercises(copy.id, list, 0);
  await ok(supabase.from('plan_entries').update({ workout_id: copy.id }).eq('id', entryId));
}

/**
 * Changes one session's own columns (`entry`: its date, the ride logged) and, once it's on a copy of its own (see
 * setSessionExercises), that copy's (`workout`: name, icon, notes and so on). Written whole each time, so saving it
 * again (an edit made on low signal, sent when the connection is back) is always right. The saved workout is never
 * changed here: a session still sharing it refuses a workout change.
 */
export async function patchSession(entryId: string, patch: { workout?: Record<string, unknown>; entry?: Record<string, unknown> }) {
  const [entry]: any[] = await ok(supabase.from('plan_entries').select('id, workout_id').eq('id', entryId));
  if (!entry) throw new Error('That workout is no longer on your calendar.');
  if (patch.workout && Object.keys(patch.workout).length) {
    const w = await workoutById(entry.workout_id);
    if (!w || !w.archived) throw new Error('That workout changed on another device.');
    await ok(supabase.from('workouts').update(patch.workout).eq('id', w.id));
  }
  if (patch.entry && Object.keys(patch.entry).length) await ok(supabase.from('plan_entries').update(patch.entry).eq('id', entryId));
}
