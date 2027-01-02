import type { SupabaseClient } from '@supabase/supabase-js';
import { workoutWindow, type WatchStats } from '@moonshot/core/health/watch';
import type { Model } from '@moonshot/core/types';
import { settingsNow } from '../data/settings';
import { watchStats, watchWorkouts } from './healthConnect';

// A finished session's watch numbers (phone-app spec, rule 68): read from Health Connect for the time it took and
// saved with the session, so the web shows them too. Only once the watch migration has run; a save that fails is
// kept and tried again with the next one.

const waiting: Record<string, WatchStats> = {};

async function send(db: SupabaseClient, id: string, w: WatchStats) {
  const { error } = await db.from('plan_entries').update({ watch: w }).eq('id', id);
  if (error) waiting[id] = w;
  else delete waiting[id];
}

/** Saves the watch's numbers with a session and puts them on the plan showing. */
export async function saveWatch(db: SupabaseClient, model: Model | null, id: string, w: WatchStats, patchModel: (fn: (m: Model) => Model) => void) {
  if (!model || !model.watchReady) return;
  patchModel((m) => ({ ...m, entries: m.entries.map((e) => (e.av.id === id ? { ...e, av: { ...e.av, watch: w } } : e)) }));
  for (const [other, kept] of Object.entries(waiting)) if (other !== id) void send(db, other, kept);
  await send(db, id, w);
}

/**
 * After Finish: the watch's heart rate and calories for the workout (a strength session the watch recorded over the
 * same time, else the minutes recorded up to Finish), saved if the watch has any.
 */
export async function watchAfterFinish(db: SupabaseClient, model: Model | null, id: string, minutes: number, patchModel: (fn: (m: Model) => Model) => void, lifting: boolean) {
  if (!settingsNow().healthOn || !model || !model.watchReady || minutes <= 0) return;
  const now = Date.now();
  const around = lifting ? await watchWorkouts(now - (minutes + 60) * 60000, now) : [];
  const span = workoutWindow(now, minutes, around);
  const w = await watchStats(span.start, span.end, span.from);
  if (w) await saveWatch(db, model, id, w, patchModel);
}
