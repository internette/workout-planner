import { lastLogged, lastOffers, offerFor, programChanges, programLifts, withLast } from './lastNumbers';

const entries = [
  { iso: '2026-12-01', av: { id: 'a' } },
  { iso: '2026-12-08', av: { id: 'b' } },
  { iso: '2026-12-20', av: { id: 'future' } },
];
const setLog = {
  a: {
    'Leg Press': [
      { w: 90, r: 10 },
      { w: 90, r: 10 },
      { w: 90, r: 10 },
    ],
  },
  b: {
    'Leg Press': [
      { w: 110, r: 10 },
      { w: 110, r: 10 },
      { w: 100, r: 10 },
    ],
    'Bench Press': [
      { w: 45, r: 8 },
      { w: 45, r: 8 },
      { w: 40, r: 6 },
    ],
    'Push-up': [
      { w: null, r: 10 },
      { w: null, r: 12 },
    ],
    'Cable Hip Abduction · Left': [
      { w: 15, r: 12 },
      { w: 15, r: 12 },
    ],
  },
  future: { 'Leg Press': [{ w: 200, r: 5 }] },
};
const today = '2026-12-12';

describe('last numbers', () => {
  it('uses the latest session up to today, not one ahead', () => {
    expect(lastLogged(entries, setLog, 'Leg Press', today)).toEqual(setLog.b['Leg Press']);
  });

  it('is how many sets were done, and the heaviest set’s weight and reps', () => {
    expect(offerFor({ name: 'Bench Press', sets: '3 × 10', weight: '40 lb' }, setLog.b['Bench Press'])).toEqual({
      name: 'Bench Press',
      plan: '3 × 10 · 40 lb',
      last: '3 × 8 · 45 lb',
      sets: '3 × 8',
      weight: '45 lb',
    });
  });

  it('offers nothing when last time matches the plan', () => {
    expect(offerFor({ name: 'Leg Press', sets: '3 × 10', weight: '110 lb' }, setLog.b['Leg Press'])).toBeNull();
  });

  it('offers nothing for a lift never logged', () => {
    expect(lastOffers([{ name: 'Deadlift', sets: '3 × 5', weight: '95 lb' }], entries, setLog, today)).toEqual([]);
  });

  it('keeps a timed set as planned', () => {
    expect(offerFor({ name: 'Dead Hang', sets: '3 × 45 sec', weight: 'body' }, [{ w: null, r: 1 }])).toBeNull();
  });

  it('gives bodyweight lifts sets and their best reps, and leaves the weight alone', () => {
    expect(offerFor({ name: 'Push-up', sets: '3 × 8', weight: 'body' }, setLog.b['Push-up'])).toMatchObject({
      sets: '2 × 12',
      weight: 'body',
      last: '2 × 12',
    });
  });

  it('counts each side on its own, by its exact name', () => {
    const offers = lastOffers(
      [
        { name: 'Cable Hip Abduction · Left', sets: '3 × 12', weight: '10 lb' },
        {
          name: 'Cable Hip Abduction · Right',
          sets: '3 × 12',
          weight: '10 lb',
        },
      ],
      entries,
      setLog,
      today,
    );
    expect(offers.map((o) => o.name)).toEqual(['Cable Hip Abduction · Left']);
    expect(offers[0].last).toBe('2 × 12 · 15 lb');
  });

  it('lists a lift once, even if it’s in several workouts', () => {
    const lifts = [
      { name: 'Leg Press', sets: '3 × 10', weight: '90 lb' },
      { name: 'leg press', sets: '4 × 8', weight: '80 lb' },
    ];
    expect(lastOffers(lifts, entries, setLog, today)).toHaveLength(1);
  });

  it('puts the last numbers on a lift that has them, and leaves the rest', () => {
    const offers = lastOffers([{ name: 'Bench Press', sets: '3 × 10', weight: '40 lb' }], entries, setLog, today);
    expect(
      withLast(
        {
          name: 'Bench Press',
          sets: '3 × 10',
          weight: '40 lb',
          rest: '90 sec',
        },
        offers,
      ),
    ).toEqual({
      name: 'Bench Press',
      sets: '3 × 8',
      weight: '45 lb',
      rest: '90 sec',
    });
    expect(withLast({ name: 'Squat', sets: '3 × 5', weight: '95 lb' }, offers).weight).toBe('95 lb');
  });
});

describe('last numbers in a program', () => {
  const lift = (id: string, sets: string, weight: string, name = 'Leg Press') => ({ id, name, sets, weight });
  const offers = [{ name: 'Leg Press', plan: '', last: '', sets: '3 × 10', weight: '110 lb' }];

  it('gives the first week the last numbers and moves later weeks’ weight by as much', () => {
    const blocks = [
      {
        workouts: [
          { week: 2, list: [lift('w2', '3 × 8', '100 lb')] },
          { week: 1, list: [lift('w1', '3 × 10', '90 lb')] },
        ],
      },
      { workouts: [{ week: null, list: [lift('b2', '4 × 6', '120 lb')] }] },
    ];
    expect(programChanges(blocks, 0, offers)).toEqual([
      { id: 'w1', sets: '3 × 10', weight: '110 lb' },
      { id: 'w2', sets: '3 × 8', weight: '120 lb' },
      { id: 'b2', sets: '4 × 6', weight: '140 lb' },
    ]);
  });

  it('changes every day a lift is on in its first week', () => {
    const blocks = [
      {
        workouts: [
          { week: null, list: [lift('mon', '3 × 10', '90 lb')] },
          { week: null, list: [lift('thu', '3 × 10', '90 lb')] },
        ],
      },
    ];
    expect(programChanges(blocks, 0, offers).map((c) => c.id)).toEqual(['mon', 'thu']);
  });

  it('starts from the block the program starts at', () => {
    const blocks = [
      { workouts: [{ week: null, list: [lift('base', '3 × 10', '60 lb')] }] },
      { workouts: [{ week: null, list: [lift('build', '3 × 10', '90 lb')] }] },
    ];
    expect(programChanges(blocks, 1, offers)).toEqual([{ id: 'build', sets: '3 × 10', weight: '110 lb' }]);
    expect(programLifts(blocks, 1).map((e) => e.id)).toEqual(['build']);
  });

  it('leaves lifts without an offer alone', () => {
    const blocks = [{ workouts: [{ week: null, list: [lift('sq', '3 × 5', '95 lb', 'Squat')] }] }];
    expect(programChanges(blocks, 0, offers)).toEqual([]);
  });
});
