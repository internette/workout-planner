import { stuckWith } from './stuckWith';

// docs/specs/progress.md, What you stuck with (rules 26–29).

// Day numbers for 2026 (Sundays: Oct 4, 11, 18, 25, Nov 1, 8, 15, 22, 29, Dec 6). Today is Friday Dec 11.
const D = (m: number, d: number) => Math.round(Date.UTC(2026, m - 1, d) / 864e5);
const TODAY = D(12, 11);
// The original routine, from the first week: Legs and Glutes every Monday from Oct 5.
const mondays = [D(10, 5), D(10, 12), D(10, 19), D(10, 26), D(11, 2), D(11, 9), D(11, 16), D(11, 23), D(11, 30), D(12, 7)];
const routine = mondays.map((day) => ({ day, names: ['Legs and Glutes', 'Leg Extension'] }));

describe('stuckWith', () => {
  it('finds something started later and kept up every week since', () => {
    // Dead Hang from Tuesday Nov 10: the weeks of Nov 8, 15, 22 and 29 up to last week (this week, from Dec 6, isn't
    // over, so it isn't counted).
    const hangs = [D(11, 10), D(11, 17), D(11, 24), D(12, 1), D(12, 8)].map((day) => ({ day, names: ['Dead Hang'] }));
    expect(stuckWith([...routine, ...hangs], TODAY)).toEqual([{ name: 'Dead Hang', since: D(11, 10), weeks: 4, of: 4 }]);
  });

  it('leaves out the original routine', () => {
    expect(stuckWith(routine, TODAY)).toEqual([]);
  });

  it('needs three weeks before it counts', () => {
    const fresh = [D(11, 17), D(11, 24), D(12, 1)].map((day) => ({ day, names: ['Hollow Body Hold'] }));
    // Weeks of Nov 15, 22 and 29: three.
    expect(stuckWith([...routine, ...fresh], TODAY).map((s) => s.name)).toEqual(['Hollow Body Hold']);
    expect(stuckWith([...routine, ...fresh.slice(1)], TODAY)).toEqual([]);
  });

  it('needs three in four of its weeks', () => {
    // From Nov 3: the weeks of Nov 1, 8, 15, 22 and 29 (5); done in 3 of them (Dec 8 is this week).
    const patchy = [D(11, 3), D(11, 10), D(11, 24), D(12, 8)].map((day) => ({ day, names: ['Pallof Press'] }));
    expect(stuckWith([...routine, ...patchy], TODAY)).toEqual([]);
    const steady = [...patchy, { day: D(12, 1), names: ['Pallof Press'] }];
    expect(stuckWith([...routine, ...steady], TODAY)).toEqual([{ name: 'Pallof Press', since: D(11, 3), weeks: 4, of: 5 }]);
  });

  it('drops something not done in the last 14 days', () => {
    const stopped = [D(11, 3), D(11, 10), D(11, 17), D(11, 24)].map((day) => ({ day, names: ['Cable Chest Fly'] }));
    expect(stuckWith([...routine, ...stopped], TODAY)).toEqual([]);
  });

  it('counts a workout and its exercises alike, longest-kept first, up to five', () => {
    const tuesdays = [D(10, 20), D(10, 27), D(11, 3), D(11, 10), D(11, 17), D(11, 24), D(12, 1), D(12, 8)];
    const mobility = tuesdays.map((day) => ({ day, names: ['Mobility Session', 'Couch Stretch'] }));
    const hangs = [D(11, 10), D(11, 17), D(11, 24), D(12, 1), D(12, 8)].map((day) => ({ day, names: ['Dead Hang'] }));
    expect(stuckWith([...routine, ...mobility, ...hangs], TODAY).map((s) => s.name)).toEqual(['Couch Stretch', 'Mobility Session', 'Dead Hang']);
    const many = ['A', 'B', 'C', 'D', 'E', 'F'].flatMap((n) => tuesdays.map((day) => ({ day, names: [n] })));
    expect(stuckWith([...routine, ...many], TODAY)).toHaveLength(5);
  });

  it('is empty with no sessions', () => {
    expect(stuckWith([], TODAY)).toEqual([]);
  });
});
