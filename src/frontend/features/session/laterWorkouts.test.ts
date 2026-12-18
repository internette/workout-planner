import { laterWorkouts, type DaySession } from './laterWorkouts';
import { withSide } from '@/frontend/shared/sides';

// docs/specs/live-workout.md rule 28b: the switch says how many later workouts of the program have the exercise, and
// the date of the last. Done workouts, earlier ones, other programs and workouts outside a program don't count.

const prog = (runId: string) => ({ runId, programId: 'p', name: 'Lifting', block: 'Base', week: 1, weeks: 4 });
const s = (id: string, iso: string, exKey: string, more: Partial<DaySession['av']> = {}): DaySession => ({
  iso,
  av: { id, exKey, s: 'p', program: prog('run1'), ...more },
});
const EX: Record<string, { name: string; sets: string }[]> = {
  push: [{ name: 'Bench Press', sets: '3 × 8' }],
  pull: [{ name: 'Row', sets: '3 × 8' }],
  lunge: [{ name: withSide('Lunge', 'Left'), sets: '3 × 8' }, { name: withSide('Lunge', 'Right'), sets: '3 × 8' }],
};
const exOf = (k: string) => EX[k] || [];
const today = s('t', '2026-12-18', 'push', { s: 't' });

describe('laterWorkouts', () => {
  it('counts the program\'s later workouts with the exercise, and gives the last date', () => {
    const list = [today, s('a', '2026-12-22', 'push'), s('b', '2026-12-29', 'push'), s('c', '2026-12-24', 'pull')];
    expect(laterWorkouts(list, exOf, today, 'Bench Press', '2026-12-18')).toEqual({ count: 2, last: '2026-12-29' });
  });

  it('leaves out done workouts, earlier ones and other programs', () => {
    const list = [
      today,
      s('done', '2026-12-20', 'push', { s: 'c' }),
      s('before', '2026-12-15', 'push'),
      s('other', '2026-12-22', 'push', { program: prog('run2') }),
      s('mine', '2026-12-23', 'push'),
    ];
    expect(laterWorkouts(list, exOf, today, 'Bench Press', '2026-12-18')).toEqual({ count: 1, last: '2026-12-23' });
  });

  it('counts from today for a day gone by', () => {
    const past = s('p', '2026-12-10', 'push');
    const list = [past, s('mid', '2026-12-14', 'push'), s('next', '2026-12-20', 'push')];
    expect(laterWorkouts(list, exOf, past, 'Bench Press', '2026-12-18').count).toBe(1);
  });

  it('is none outside a program', () => {
    const loose = s('x', '2026-12-18', 'push', { program: undefined });
    expect(laterWorkouts([loose, s('a', '2026-12-22', 'push')], exOf, loose, 'Bench Press', '2026-12-18')).toEqual({ count: 0, last: null });
  });

  it('matches the same side, whatever the case', () => {
    const at = s('t', '2026-12-18', 'lunge');
    expect(laterWorkouts([at, s('a', '2026-12-22', 'lunge')], exOf, at, withSide('lunge', 'Right'), '2026-12-18').count).toBe(1);
  });
});
