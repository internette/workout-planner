import { readWeek } from './weekBody';

// docs/specs/calendar.md, rules 16–16e: what the phone may send for the Week view's Push this week back and Save as program.

describe('readWeek', () => {
  it('takes a push of 1 to 4 weeks', () => {
    expect(readWeek({ do: 'push', week: '2027-01-03', weeks: 2, todayIso: '2027-01-05' })).toEqual({ do: 'push', week: '2027-01-03', weeks: 2, todayIso: '2027-01-05' });
    expect(readWeek({ do: 'push', week: '2027-01-03', weeks: 5, todayIso: '2027-01-05' })).toBeNull();
    expect(readWeek({ do: 'push', week: 'soon', weeks: 1, todayIso: '2027-01-05' })).toBeNull();
  });

  it('takes an undo of what a push did, keeping only its own fields', () => {
    const p = { runs: [{ pushId: 'p1', ids: ['a', 'b'], extra: 1 }], moved: ['c'], skipped: [{ workout_id: 'w1', scheduled_date: '2027-01-06', user_id: 'x' }], count: 3, first: '2027-01-11' };
    expect(readWeek({ do: 'undoPush', pushed: p, weeks: 1 })).toEqual({
      do: 'undoPush',
      pushed: { runs: [{ pushId: 'p1', ids: ['a', 'b'] }], moved: ['c'], skipped: [{ workout_id: 'w1', scheduled_date: '2027-01-06' }], count: 3, first: '2027-01-11' },
      weeks: 1,
    });
    expect(readWeek({ do: 'undoPush', pushed: { ...p, moved: [5] }, weeks: 1 })).toBeNull();
  });

  it('takes Save as program for a week, and turns away anything else', () => {
    expect(readWeek({ do: 'saveWeek', week: '2027-01-03', todayIso: '2027-01-05' })).toEqual({ do: 'saveWeek', week: '2027-01-03', todayIso: '2027-01-05' });
    expect(readWeek({ do: 'delete' })).toBeNull();
    expect(readWeek(null)).toBeNull();
  });
});
