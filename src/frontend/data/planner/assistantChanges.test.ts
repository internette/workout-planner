// docs/specs/assistant-plans.md, rules 29 and 38–40: reading the assistant's changes and undoing one from the app.

const calls: { table: string; op: string; arg?: any; where?: [string, any][] }[] = [];
let stored: any = null;

function query(table: string) {
  const q: any = { table, op: 'select', where: [] as [string, any][] };
  const chain = ['select', 'update', 'insert', 'delete'];
  chain.forEach((op) => (q[op] = (arg?: any) => ((q.op = op === 'select' && q.op !== 'select' ? q.op : op), op !== 'select' && (q.arg = arg), q)));
  q.eq = (c: string, v: any) => (q.where.push([c, v]), q);
  q.maybeSingle = () => Promise.resolve({ data: stored, error: null });
  q.then = (res: any) => {
    calls.push({ table, op: q.op, arg: q.arg, where: q.where });
    return Promise.resolve({ data: [], error: null }).then(res);
  };
  return q;
}

jest.mock('../supabase', () => ({ supabase: { from: (t: string) => query(t) } }));
const mocks = {
  saveDiary: jest.fn(async () => undefined),
  deleteDiary: jest.fn(async () => undefined),
  undoPush: jest.fn(async () => undefined),
  undoWeekPush: jest.fn(async () => undefined),
  patchLighter: jest.fn(async () => undefined),
  unmarkLighterWeek: jest.fn(async () => undefined),
  removeCheck: jest.fn(async () => true),
  patchCheck: jest.fn(async () => true),
};
jest.mock('./sessions', () => ({ saveDiary: (...a: any[]) => (mocks.saveDiary as any)(...a), deleteDiary: (...a: any[]) => (mocks.deleteDiary as any)(...a) }));
jest.mock('./programs', () => ({ undoPush: (...a: any[]) => (mocks.undoPush as any)(...a), undoWeekPush: (...a: any[]) => (mocks.undoWeekPush as any)(...a) }));
jest.mock('./lighterWeek', () => ({ patchLighter: (...a: any[]) => (mocks.patchLighter as any)(...a), unmarkLighterWeek: (...a: any[]) => (mocks.unmarkLighterWeek as any)(...a) }));
jest.mock('./readiness', () => ({ removeCheck: (...a: any[]) => (mocks.removeCheck as any)(...a), patchCheck: (...a: any[]) => (mocks.patchCheck as any)(...a) }));

import { canUndo, toChange, undoAssistantChange, type AssistantChange } from './assistantChanges';

const change = (id: string, over: Partial<AssistantChange> = {}): AssistantChange => ({
  id, source: 'claude', action: 'log_workout', text: 'Logged Leg Day on Tue, Dec 29.', before: {}, at: '2026-12-31T10:00:00Z', ...over,
});

beforeEach(() => {
  calls.length = 0;
  Object.values(mocks).forEach((m) => m.mockClear());
  stored = { result: { kind: 'assistant_change', action: 'log_workout', text: 'x' } };
});

describe('reading a change', () => {
  it('reads a note as a change, and nothing else', () => {
    const row = { id: 7, created_at: '2026-12-31T10:00:00Z', result: { kind: 'assistant_change', source: 'chatgpt', action: 'move_workout', text: 'Moved Core.', entryId: 'p1', before: { scheduled_date: '2027-01-02' }, at: '2026-12-31T10:00:00Z', seen: true } };
    expect(toChange(row)).toEqual({ id: '7', source: 'chatgpt', action: 'move_workout', text: 'Moved Core.', entryId: 'p1', before: { scheduled_date: '2027-01-02' }, at: '2026-12-31T10:00:00Z', seen: true });
    expect(toChange({ id: 1, result: { kind: 'lighter_week' } })).toBeNull();
    expect(toChange({ id: 1, result: { kind: 'assistant_change' } })).toBeNull();
  });
});

describe('which changes can be undone (rule 39)', () => {
  it('can undo a change unless it is undone or a later change touched the same workout', () => {
    const logged = change('a', { entryId: 'p29', at: '2026-12-31T10:00:00Z' });
    const entry = change('b', { action: 'write_chronicle_entry', entryId: 'p29', at: '2026-12-31T10:05:00Z' });
    const pushed = change('c', { action: 'push_week_back', at: '2026-12-31T10:06:00Z' });
    expect(canUndo(entry, [logged, entry, pushed])).toBe(true);
    expect(canUndo(logged, [logged, entry, pushed])).toBe(false);
    expect(canUndo(logged, [logged, { ...entry, undone: true }, pushed])).toBe(true);
    expect(canUndo(pushed, [logged, entry, pushed])).toBe(true);
    expect(canUndo({ ...pushed, undone: true }, [])).toBe(false);
  });
});

describe('undoing a change from the app (rule 29)', () => {
  it('puts a logged workout back as it was, and marks the note undone and seen', async () => {
    const before = { done_exercises: [], set_log: {}, status: 'planned', completed_at: null, actual_minutes: null };
    await undoAssistantChange(change('n1', { entryId: 'p29', before }), '2026-12-31');
    expect(calls[0]).toMatchObject({ table: 'plan_entries', op: 'update', arg: before, where: [['id', 'p29']] });
    const mark = calls.find((c) => c.table === 'coach_checkins' && c.op === 'update');
    expect(mark?.arg).toEqual({ result: { kind: 'assistant_change', action: 'log_workout', text: 'x', undone: true, seen: true } });
    expect(mark?.where).toEqual([['id', 'n1']]);
  });

  it('puts a moved workout back on its day', async () => {
    await undoAssistantChange(change('n2', { action: 'move_workout', entryId: 'p31b', before: { scheduled_date: '2027-01-02' } }), '2026-12-31');
    expect(calls[0]).toMatchObject({ table: 'plan_entries', op: 'update', arg: { scheduled_date: '2027-01-02' } });
  });

  it('puts the Chronicle entry back, or takes a new one away', async () => {
    await undoAssistantChange(change('n3', { action: 'write_chronicle_entry', entryId: 'p27', before: { diary: { mood: 'happy', rpe: 4, notes: 'Felt strong.' } } }), '2026-12-31');
    expect(mocks.saveDiary).toHaveBeenCalledWith('p27', { mood: 'happy', rpe: 4, note: 'Felt strong.' });
    await undoAssistantChange(change('n4', { action: 'write_chronicle_entry', entryId: 'p29', before: { diary: null } }), '2026-12-31');
    expect(mocks.deleteDiary).toHaveBeenCalledWith('p29');
  });

  it('undoes pushes, a lighter week and readiness changes with the app’s own saves', async () => {
    await undoAssistantChange(change('n5', { action: 'push_program_back', before: { pushId: 'k', ids: ['p04'], weeks: 2 } }), '2026-12-31');
    expect(mocks.undoPush).toHaveBeenCalledWith('k', ['p04'], 2);
    const pushed = { runs: [], moved: ['p29'], skipped: [], count: 1, first: '2027-01-05' };
    await undoAssistantChange(change('n6', { action: 'push_week_back', before: { pushed, weeks: 1 } }), '2026-12-31');
    expect(mocks.undoWeekPush).toHaveBeenCalledWith(pushed, 1);
    await undoAssistantChange(change('n7', { action: 'take_lighter_week', before: { undo: [{ entryId: 'p04', patches: {} }], markId: 'm1' } }), '2026-12-31');
    expect(mocks.patchLighter).toHaveBeenCalledWith([{ entryId: 'p04', patches: {} }], '2026-12-31');
    expect(mocks.unmarkLighterWeek).toHaveBeenCalledWith('m1');
    await undoAssistantChange(change('n8', { action: 'add_readiness_check', before: { checkId: 'c9' } }), '2026-12-31');
    expect(mocks.removeCheck).toHaveBeenCalledWith('c9');
    await undoAssistantChange(change('n9', { action: 'answer_quick_check', before: { checkId: 'c2', answers: {} } }), '2026-12-31');
    expect(mocks.patchCheck).toHaveBeenCalledWith('c2', expect.any(Function));
  });

  it('brings a removed check back, in this week', async () => {
    const result = { kind: 'readiness', type: 'own', name: 'Ski season', setOn: '2026-12-01' };
    await undoAssistantChange(change('n10', { action: 'remove_readiness_check', before: { result } }), '2026-12-31');
    expect(calls[0]).toMatchObject({ table: 'coach_checkins', op: 'insert', arg: { week_start: '2026-12-28', result } });
  });

  it("says so when it can't", async () => {
    mocks.removeCheck.mockResolvedValueOnce(false);
    await expect(undoAssistantChange(change('n11', { action: 'add_readiness_check', before: { checkId: 'c9' } }), '2026-12-31')).rejects.toThrow("That didn't go through");
    await expect(undoAssistantChange(change('n12', { action: 'something_new' }), '2026-12-31')).rejects.toThrow("can't be undone here");
  });
});
