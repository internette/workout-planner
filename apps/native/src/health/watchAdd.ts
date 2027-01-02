import type { SupabaseClient } from '@supabase/supabase-js';
import { finishSave } from '@moonshot/core/plan/sessionSaves';
import { watchActual, watchNewWorkout, watchSessionRow, watchWorkoutFor, type WatchWorkout } from '@moonshot/core/health/watch';
import type { Model } from '@moonshot/core/types';
import { createNew } from '../data/edit';
import { sendSave } from '../data/sessions';
import { setSetting, settingsNow } from '../data/settings';
import { watchStats } from './healthConnect';

/**
 * + Add on Also on your watch today (phone-app spec, rule 70): a Run/Walk or Cycling session on today, already done
 * with the watch workout's figures, and its heart rate and calories. It goes on as the saved "Run", "Walk" or "Ride"
 * workout, made the first time. Needs a connection, as adding a workout does. False when it couldn't be saved.
 */
export async function addFromWatch(db: SupabaseClient, idToken: () => Promise<string | null>, model: Model, w: WatchWorkout, iso: string): Promise<boolean> {
  let entryId: string | null = null;
  const have = watchWorkoutFor(w.kind, model.workouts);
  if (have) {
    const { data, error } = await db.from('plan_entries').insert(watchSessionRow(have, iso, w)).select('id').single();
    if (error || !data) return false;
    entryId = (data as { id: string }).id;
  } else {
    const r = await createNew(idToken, watchNewWorkout(w, iso, !!model.runReady), iso);
    if (!r || !r.entryId) return false;
    entryId = r.entryId;
    const a = watchActual(w);
    await sendSave(db, finishSave(entryId, { ride: true, minutes: a.minutes, dist: a.dist, elev: a.elev })).catch(() => undefined);
  }
  setSetting('watchAdded', [...settingsNow().watchAdded, w.id]);
  if (model.watchReady) {
    const stats = await watchStats(w.start, w.end, w.id);
    if (stats) await db.from('plan_entries').update({ watch: stats }).eq('id', entryId);
  }
  return true;
}
