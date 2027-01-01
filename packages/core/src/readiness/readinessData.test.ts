// docs/specs/progress.md, Readiness, rules 20 and 21: what counts as done for a sign, and the planned days for To get there.
import { plannedFrom, plannedWith, withSession, workoutsFrom } from './readinessData';

const av = (id: string, x: Record<string, unknown> = {}) => ({ id, exKey: id, s: 'c', name: 'Pull day', time: '45 min', areas: ['Back'], warmup: false, stretch: false, yoga: false, ...x }) as any;
const ex = (name: string, sets: string, weight = 'body') => ({ name, sets, weight, rest: '60 sec', i: '', areas: [] }) as any;

describe('workoutsFrom', () => {
  const data = {
    entries: [
      { m: 11, d: 16, iso: '2026-12-16', av: av('a') },
      { m: 11, d: 23, iso: '2026-12-23', av: av('b', { s: 'p' }) },
    ],
    EXV: {
      a: [ex('Lat Pulldown', '3 × 8', '60 lb'), ex('Dead Hang', '3 × 30 sec'), ex('Lunge · Left', '3 × 10'), ex('Lunge · Right', '3 × 10'), ex('Row', '3 × 10', '40 lb')],
      b: [ex('Dead Hang', '3 × 30 sec')],
    },
    done: { a: ['Lat Pulldown', 'Dead Hang'] },
    rideDone: {},
    setLog: { a: { 'Lat Pulldown': [{ w: 65, r: 8 }, { w: 65, r: 7 }], 'Lunge · Left': [{ w: null, r: 10 }, { w: null, r: 10 }, { w: null, r: 10 }], 'Lunge · Right': [{ w: null, r: 10 }, { w: null, r: 10 }] } },
    DIARY: {},
  };
  const [w, ...rest] = workoutsFrom(data as any);

  it('lists only finished workouts, with their kind and areas', () => {
    expect(rest).toEqual([]);
    expect(w).toMatchObject({ iso: '2026-12-16', kind: 'lift', areas: ['Back'] });
  });
  it('counts logged sets as done', () => {
    expect(w.exercises['Lat Pulldown']).toEqual({ sets: [{ w: 65, r: 8 }, { w: 65, r: 7 }], seconds: null });
  });
  it('counts a ticked hold at its planned time, since holds are not logged', () => {
    expect(w.exercises['Dead Hang']).toEqual({ sets: [{ w: null, r: null }, { w: null, r: null }, { w: null, r: null }], seconds: 30 });
  });
  it('counts both sides as one exercise, judged by the side with fewer sets', () => {
    expect(w.exercises.Lunge.sets).toHaveLength(2);
  });
  it('leaves out an exercise neither ticked nor logged', () => {
    expect(w.exercises.Row).toBeUndefined();
  });
  it('counts a ticked exercise without logged sets as planned', () => {
    const [x] = workoutsFrom({ ...data, done: { a: ['Row'] }, setLog: {} } as any);
    expect(x.exercises.Row).toEqual({ sets: [{ w: 40, r: 10 }, { w: 40, r: 10 }, { w: 40, r: 10 }], seconds: null });
  });
});

describe('plannedWith', () => {
  it('lists the planned days from today on that hold an exercise, either side', () => {
    const data = {
      entries: [
        { iso: '2026-12-16', av: av('a', { s: 'p' }) },
        { iso: '2026-12-23', av: av('b', { s: 'p' }) },
        { iso: '2026-12-21', av: av('c', { s: 'c' }) },
      ],
      EXV: { a: [ex('Dead Hang', '3 × 30 sec')], b: [ex('Dead Hang · Left', '3 × 30 sec')], c: [ex('Dead Hang', '3 × 30 sec')] },
    };
    expect(plannedWith(data as any, 'dead hang', '2026-12-19')).toEqual(['2026-12-23']);
  });
});

describe('plannedFrom and withSession', () => {
  const data = {
    entries: [
      { iso: '2026-12-19', av: av('a', { s: 'p', name: 'Pull day' }) },
      { iso: '2026-12-18', av: av('b', { s: 'p' }) },
      { iso: '2026-12-23', av: av('c', { s: 'c' }) },
    ],
    EXV: { a: [ex('Dead Hang', '3 × 30 sec')], b: [], c: [] },
  };
  it('lists the planned workouts from today on, not done', () => {
    expect(plannedFrom(data as any, '2026-12-19')).toEqual([{ iso: '2026-12-19', entryId: 'a', name: 'Pull day', exercises: ['Dead Hang'] }]);
  });
  it('counts the workout being finished as done, or leaves it out', () => {
    expect(withSession(data as any, 'a', true).entries[0].av.s).toBe('c');
    expect(withSession(data as any, 'c', false).entries[2].av.s).toBe('p');
  });
});
