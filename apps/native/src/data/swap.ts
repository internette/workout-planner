import type { SupabaseClient } from '@supabase/supabase-js';
import { exerciseRow } from '@moonshot/core/plan/convert';
import type { Exercise } from '@moonshot/core/types';

// A swap on the phone (live-workout spec, rule 33; phone-app spec, rule 23): the session gets exactly this list, on a
// copy of its workout of its own, so the saved workout, the program and other sessions stay as they are. The same rows
// the web app writes (src/frontend/data/planner/swap.ts); only the database client is the phone's. The whole list is
// written each time, so sending it again is always right.

const ok = async <T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as T;
};

export async function setSessionExercises(db: SupabaseClient, entryId: string, list: Exercise[]) {
  const [entry] = await ok<any[]>(db.from('plan_entries').select('id, workout_id').eq('id', entryId));
  if (!entry) throw new Error('That workout is no longer on your calendar.');
  const [w] = await ok<any[]>(db.from('workouts').select('*').eq('id', entry.workout_id));
  if (!w) throw new Error('That workout is no longer on your calendar.');
  const rows = (workoutId: string) => list.map((x, i) => ({ workout_id: workoutId, order_index: i, ...exerciseRow(x) }));
  const sharers = await ok<any[]>(db.from('plan_entries').select('id').eq('workout_id', w.id));
  if (w.archived && sharers.every((r) => r.id === entryId)) {
    await ok(db.from('workout_exercises').delete().eq('workout_id', w.id));
    if (list.length) await ok(db.from('workout_exercises').insert(rows(w.id)));
    return w.id as string;
  }
  const { id: _id, created_at: _created, ...rest } = w;
  const lineage = 'source_workout_id' in w ? { source_workout_id: w.source_workout_id || w.id } : {};
  const [copy] = await ok<any[]>(db.from('workouts').insert({ ...rest, ...lineage, archived: true, repeat_enabled: false }).select('id'));
  if (list.length) await ok(db.from('workout_exercises').insert(rows(copy.id)));
  await ok(db.from('plan_entries').update({ workout_id: copy.id }).eq('id', entryId));
  return copy.id as string;
}
