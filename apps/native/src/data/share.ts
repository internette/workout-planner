import * as Crypto from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { newShareId, SHARE_LIMITS, type SharedProgram } from '@moonshot/core/sharedProgram';
import type { MyShare } from '@moonshot/core/spellbook/share';

// A program's link, saved through the phone's own database client the way the web's data layer saves it
// (src/frontend/data/planner/share.ts): one row in shared_programs per program or run.

/** What a link belongs to: one of the person's programs, or a run of one (the program as it was then). */
export type ShareTarget = { programId: string } | { runId: string };
const targetCol = (t: ShareTarget) => ('runId' in t ? { col: 'run_id', id: t.runId } : { col: 'program_id', id: t.programId });
const FIELDS = 'id, name, opens, updated_at';
const shareOf = (r: { id: string; name: string; opens: number; updated_at: string }): MyShare => ({ id: r.id, name: r.name, opens: r.opens, updatedAt: r.updated_at });

/** The link it's shared at, if any. Null when there's none; throws when it can't be read. */
export async function myShare(db: SupabaseClient, target: ShareTarget): Promise<MyShare | null> {
  const { col, id } = targetCol(target);
  const { data, error } = await db.from('shared_programs').select(FIELDS).eq(col, id).limit(1);
  if (error) throw error;
  return data?.[0] ? shareOf(data[0]) : null;
}

/** Shares it, or updates its link (the same link) to show it as it is now. */
export async function shareProgram(db: SupabaseClient, target: ShareTarget, name: string, program: SharedProgram, existing: string | null): Promise<MyShare> {
  const { col, id } = targetCol(target);
  const fields = { name: name.trim().slice(0, SHARE_LIMITS.name), program, updated_at: new Date().toISOString() };
  const { data, error } = existing
    ? await db.from('shared_programs').update(fields).eq('id', existing).select(FIELDS)
    : await db.from('shared_programs').insert({ id: newShareId(Crypto.getRandomBytes(12)), [col]: id, ...fields }).select(FIELDS);
  if (error || !data?.[0]) throw error || new Error('Not saved');
  return shareOf(data[0]);
}

/** Turns a link off. */
export async function stopSharing(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('shared_programs').delete().eq('id', id);
  if (error) throw error;
}
