import type { SupabaseClient } from '@supabase/supabase-js';
import { PLAN_READS } from '@moonshot/core/plan/reads';
import { loadPlan, readPlanRows } from './plan';

// Phone app spec, rule 16: the phone reads the web's rows, from the shared list, and saves back the same fixes.

type Call = { table: string; steps: string[] };

/** A stand-in database that records each query and answers from `tables`. */
function fakeDb(tables: Record<string, any[]>) {
  const calls: Call[] = [];
  const updates: { table: string; patch: unknown; id: unknown }[] = [];
  const db = {
    from(table: string) {
      const call: Call = { table, steps: [] };
      const q: any = {
        select: (cols: string) => (call.steps.push(`select ${cols}`), q),
        eq: (c: string, v: string) => (call.steps.push(`eq ${c}=${v}`), q),
        order: (c: string, o: { ascending: boolean }) => (call.steps.push(`order ${c} ${o.ascending ? 'asc' : 'desc'}`), q),
        limit: (n: number) => (call.steps.push(`limit ${n}`), q),
        update: (patch: unknown) => ({ eq: (_c: string, id: unknown) => (updates.push({ table, patch, id }), Promise.resolve({ error: null })) }),
        then: (done: (r: unknown) => void) => done({ data: tables[table] ?? [], error: null }),
      };
      calls.push(call);
      return q;
    },
  };
  return { db: db as unknown as SupabaseClient, calls, updates };
}

it('runs every shared read, with its columns, filters and order', async () => {
  const { db, calls } = fakeDb({});
  await readPlanRows(db);
  expect(calls.map((c) => c.table)).toEqual(PLAN_READS.map((r) => r.table));
  expect(calls.find((c) => c.table === 'plan_entries')!.steps).toEqual(['select *', 'order scheduled_date asc', 'order id asc']);
  expect(calls.find((c) => c.table === 'coach_checkins')!.steps).toEqual([
    'select result, created_at', 'eq result->>kind=push_back', 'order created_at asc',
  ]);
  expect(calls.find((c) => c.table === 'program_runs')!.steps).toContain('order created_at desc');
});

it("builds the web's plan from the rows, and saves back the fixes it finds", async () => {
  const { db, updates } = fakeDb({
    workouts: [{ id: 'w1', name: 'Core', kind: 'lift' }],
    workout_exercises: ['e1', 'e2'].map((id) => ({ id, workout_id: 'w1', name: 'Pallof Press', sets: 3, reps: 8 })),
    plan_entries: [{ id: 'p1', workout_id: 'w1', scheduled_date: '2026-12-10', done_exercises: ['Pallof Press'] }],
  });
  const { model, rows } = await loadPlan(db, new Date(2026, 11, 11), '#D63479');
  expect(rows.workouts.length).toBeGreaterThan(0);
  expect(model.EX.Core.map((e) => e.name)).toEqual(['Pallof Press · Left', 'Pallof Press · Right']);
  await new Promise((r) => setTimeout(r, 0));
  expect(updates.map((u) => u.table)).toEqual(['workout_exercises', 'workout_exercises', 'plan_entries']);
});
