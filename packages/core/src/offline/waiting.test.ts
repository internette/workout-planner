// Checked against docs/specs/workout-editor.md rules 35–37 ("Only this workout" kept on the phone, shown at once, on a
// copy of its own with exactly the list shown) and getting-in.md rule 15 (last write wins).
import { mergeWaiting, syncPill, waitingLines, withWaiting } from './waiting';
import type { PlanRows } from '../plan/reads';

const rows = () =>
  ({
    workouts: [{ id: 'w1', name: 'Pull day', icon: 'h', notes: null, archived: false }],
    exercises: [{ id: 'e1', workout_id: 'w1', name: 'Lat Pulldown', sets: 3, reps: 10, weight_value: 70, weight_unit: 'lb', order_index: 0 }],
    plan: [{ id: 's1', workout_id: 'w1', scheduled_date: '2026-12-31', status: 'planned', done_exercises: [] }],
    diary: [],
  }) as unknown as PlanRows;

const list = [{ name: 'Lat Pulldown', sets: '3 × 10', weight: '75 lb', rest: '60 sec', i: 'h', areas: [] }] as any;

describe('withWaiting: an edit kept on the phone shows at once', () => {
  it('puts the session on a copy of its own with the list shown and the workout changes on it', () => {
    const out = withWaiting(rows(), {}, { s1: { swap: list, patch: { workout: { name: 'Pull day (light)', notes: 'Easy' } } } });
    const session = (out.plan as any[]).find((r) => r.id === 's1');
    const copy = (out.workouts as any[]).find((w) => w.id === session.workout_id);
    expect(copy).toMatchObject({ name: 'Pull day (light)', notes: 'Easy', archived: true });
    const mine = (out.exercises as any[]).filter((e) => e.workout_id === copy.id);
    expect(mine.map((e) => [e.name, e.weight_value])).toEqual([['Lat Pulldown', 75]]);
  });

  it('leaves the saved workout and its exercises as they are', () => {
    const out = withWaiting(rows(), {}, { s1: { swap: list, patch: { workout: { name: 'Other' } } } });
    expect((out.workouts as any[]).find((w) => w.id === 'w1').name).toBe('Pull day');
    expect((out.exercises as any[]).find((e) => e.id === 'e1').weight_value).toBe(70);
  });

  it('moves the session to its new date without a copy when only its date changed', () => {
    const out = withWaiting(rows(), {}, { s1: { patch: { entry: { scheduled_date: '2027-01-02' } } } });
    const session = (out.plan as any[]).find((r) => r.id === 's1');
    expect(session).toMatchObject({ workout_id: 'w1', scheduled_date: '2027-01-02' });
    expect(out.workouts).toHaveLength(1);
  });
});

describe('mergeWaiting: a newer change on top of one still waiting', () => {
  it('keeps every column changed, the newer value winning', () => {
    const was = { patch: { workout: { name: 'A', notes: 'n' }, entry: { scheduled_date: '2026-12-31' } } };
    const next = { patch: { workout: { name: 'B' }, entry: {} } };
    expect(mergeWaiting(was, next).patch).toEqual({ workout: { name: 'B', notes: 'n' }, entry: { scheduled_date: '2026-12-31' } });
  });

  it('takes the newer exercise list whole', () => {
    const was = { swap: list, finish: { ride: false, minutes: 40 } };
    const newer = [{ ...list[0], weight: '80 lb' }];
    const out = mergeWaiting(was, { swap: newer });
    expect(out.swap).toBe(newer);
    expect(out.finish).toEqual({ ride: false, minutes: 40 });
  });

  it('starts from nothing', () => {
    expect(mergeWaiting(undefined, { rideDone: true })).toEqual({ rideDone: true });
  });
});

describe('a change to the workout itself, waiting on the phone', () => {
  it('shows on this session at once, on a copy only this phone has, and the saved workout waits for the sync', () => {
    const edit = { entryId: 's1', workoutId: 'w1' } as any;
    const out = withWaiting(rows(), {}, { s1: { template: { edit, todayIso: '2026-12-31', list, workout: { name: 'Pull day+' } } } });
    const session = (out.plan as any[]).find((r) => r.id === 's1');
    expect(session.workout_id).not.toBe('w1');
    expect((out.workouts as any[]).find((w) => w.id === session.workout_id).name).toBe('Pull day+');
    expect((out.workouts as any[]).find((w) => w.id === 'w1').name).toBe('Pull day');
  });

  it('queues carries to later workouts in the order they were made', () => {
    const a = { runId: 'r', entryId: 's1', todayIso: '2026-12-31', sets: [] };
    const b = { ...a, todayIso: '2027-01-01' };
    expect(mergeWaiting(mergeWaiting(undefined, { spread: [a] }), { spread: [b] }).spread).toEqual([a, b]);
  });
});

describe('what the pill says (getting-in rules 15–16)', () => {
  it('lists what is waiting, a line each, by workout', () => {
    const name = (id: string) => ({ s1: 'Pull day', s2: 'Leg day' } as Record<string, string>)[id];
    expect(waitingLines({ s1: {} }, { s2: { swap: [], finish: { ride: false, minutes: 40 }, diary: { mood: null, rpe: 3, note: '' } } }, name)).toEqual([
      'Sets and ticks on Pull day',
      'Exercises swapped on Leg day',
      'Finishing Leg day',
      'Chronicle entry for Leg day',
    ]);
  });
  it('says Offline with how many are waiting, then Saved for a moment', () => {
    expect(syncPill({ offline: true, waitingCount: 4, justSaved: false })).toEqual({ tone: 'offline', text: 'Offline · 4 waiting' });
    expect(syncPill({ offline: true, waitingCount: 0, justSaved: false })!.text).toBe('Offline');
    expect(syncPill({ offline: false, waitingCount: 0, justSaved: true })!.text).toBe('Saved');
    expect(syncPill({ offline: false, waitingCount: 0, justSaved: false })).toBeNull();
  });
});
