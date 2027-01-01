// What a session's saves write: ticking exercises off (with each set's log), marking a ride done, finishing, undoing
// Finish, and the Chronicle entry. As rows and columns only, so the web app and the phone app write exactly the same;
// each sends them with its own database client.

import { completionCols, numOrNull } from './convert';
import type { SetLog } from '../types';

/** A write to one row: `table`, matched on `match`, with `patch`, or upserted as `row` on `onConflict`. */
export type SessionSave =
  | { table: 'plan_entries'; id: string; patch: Record<string, unknown> }
  | { table: 'diary_entries'; row: Record<string, unknown>; onConflict: 'plan_entry_id' };

/** A session's ticks: the exercises done and whether that completes it, and, once the set log migration has run, what
 * each set actually was (`log`; left out, the column isn't written). */
export const ticksSave = (entryId: string, names: string[], completed: boolean, log?: SetLog): SessionSave => ({
  table: 'plan_entries',
  id: entryId,
  patch: { done_exercises: names, ...completionCols(completed), ...(log !== undefined ? { set_log: log } : {}) },
});

export const rideDoneSave = (entryId: string, completed: boolean): SessionSave => ({ table: 'plan_entries', id: entryId, patch: completionCols(completed) });

/** Finishing a session: what it actually took. Finished is completed, for a lift as for a ride, so nothing later
 * treats it as still to come; a ride's distance and climb are recorded too. */
export const finishSave = (entryId: string, f: { ride: boolean; minutes: number; dist?: string; elev?: string }): SessionSave => ({
  table: 'plan_entries',
  id: entryId,
  patch: {
    actual_minutes: f.minutes || null,
    ...completionCols(true),
    ...(f.ride ? { actual_distance_miles: numOrNull(f.dist), actual_elevation_ft: numOrNull(f.elev) } : {}),
  },
});

/** Undoes Finish: the session goes back to not done, and what it actually took is cleared. */
export const reopenSave = (entryId: string): SessionSave => ({
  table: 'plan_entries',
  id: entryId,
  patch: { ...completionCols(false), actual_minutes: null, actual_distance_miles: null, actual_elevation_ft: null },
});

/** A Chronicle entry for a session: mood (optional), effort (optional) and a note. Saved again, it replaces itself. */
export const diarySave = (entryId: string, e: { mood: string | null; rpe: number | null; note: string }): SessionSave => ({
  table: 'diary_entries',
  row: { plan_entry_id: entryId, mood: e.mood ? e.mood.toLowerCase() : null, rpe: e.rpe || null, notes: e.note },
  onConflict: 'plan_entry_id',
});
