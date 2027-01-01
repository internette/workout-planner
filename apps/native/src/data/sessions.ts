import type { SupabaseClient } from '@supabase/supabase-js';
import { ticksSave, type SessionSave } from '@moonshot/core/plan/sessionSaves';
import type { SetLog } from '@moonshot/core/types';

// The phone's session saves (docs/specs/phone-app.md, rule 17): the same rows and columns the web app writes, built by
// @moonshot/core/plan/sessionSaves. Only sending them is the phone's own, with its database client.

/** Sends one save. Throws when the database says no, so the screen can say it didn't save. */
export async function sendSave(db: SupabaseClient, save: SessionSave): Promise<void> {
  const { error } =
    save.table === 'plan_entries'
      ? await db.from(save.table).update(save.patch).eq('id', save.id)
      : await db.from(save.table).upsert(save.row, { onConflict: save.onConflict });
  if (error) throw new Error(error.message);
}

/** Saves a session's ticks, with each set's log once the set log migration has run: what "Done set" hands back. */
export const saveTicks = (db: SupabaseClient, entryId: string, ticks: { names: string[]; completed: boolean; log?: SetLog }) =>
  sendSave(db, ticksSave(entryId, ticks.names, ticks.completed, ticks.log));
