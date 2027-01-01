import type { SupabaseClient } from '@supabase/supabase-js';
import { diarySave } from '@moonshot/core/plan/sessionSaves';
import { saveTicks, sendSave } from './sessions';

// Phone app spec, rule 17: the phone saves a workout's ticks and sets to the same rows and columns as the web app.

function fakeDb(error: { message: string } | null = null) {
  const writes: unknown[] = [];
  const db = {
    from: (table: string) => ({
      update: (patch: unknown) => ({ eq: (c: string, id: unknown) => (writes.push({ table, update: patch, [c]: id }), Promise.resolve({ error })) }),
      upsert: (row: unknown, o: unknown) => (writes.push({ table, upsert: row, o }), Promise.resolve({ error })),
    }),
  };
  return { db: db as unknown as SupabaseClient, writes };
}

it('saves ticks and the set log to the workout’s row', async () => {
  const { db, writes } = fakeDb();
  await saveTicks(db, 'e1', { names: ['Squat'], completed: false, log: { Squat: [{ w: 40, r: 8 }] } as any });
  expect(writes).toEqual([
    { table: 'plan_entries', id: 'e1', update: expect.objectContaining({ done_exercises: ['Squat'], set_log: { Squat: [{ w: 40, r: 8 }] } }) },
  ]);
});

it('leaves the set log out until it can be saved', async () => {
  const { db, writes } = fakeDb();
  await saveTicks(db, 'e1', { names: ['Squat'], completed: true });
  expect((writes[0] as any).update).not.toHaveProperty('set_log');
});

it('upserts a Chronicle entry on its workout', async () => {
  const { db, writes } = fakeDb();
  await sendSave(db, diarySave('e1', { mood: 'good', rpe: 6, note: 'Felt strong' } as any));
  expect(writes[0]).toMatchObject({ table: 'diary_entries', o: { onConflict: 'plan_entry_id' } });
});

it('throws when the database says no', async () => {
  const { db } = fakeDb({ message: 'nope' });
  await expect(saveTicks(db, 'e1', { names: [], completed: false })).rejects.toThrow('nope');
});
