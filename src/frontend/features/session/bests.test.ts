import { bestIn, bestOf, bestsIn, bestSpoken, bestValue } from './bests';

// docs/specs/live-workout.md, "New bests" (rules 34 and 35).

describe('bestOf', () => {
  const before = [
    { w: 40, r: 8 },
    { w: 45, r: 6 },
    { w: 35, r: 10 },
  ];

  it('is never a best the first time an exercise is done', () => {
    expect(bestOf({ w: 100, r: 10 }, [])).toBeNull();
    expect(bestOf({ w: 100, r: 10 }, undefined)).toBeNull();
  });

  it('is a best when heavier than ever', () => {
    expect(bestOf({ w: 50, r: 3 }, before)).toEqual({ s: { w: 50, r: 3 }, kind: 'heavier', was: 'was 45 lb' });
  });

  it('is a best with more reps at that weight or heavier', () => {
    expect(bestOf({ w: 45, r: 7 }, before)).toEqual({ s: { w: 45, r: 7 }, kind: 'reps', was: 'was 45 lb × 6' });
    expect(bestOf({ w: 40, r: 9 }, before)).toEqual({ s: { w: 40, r: 9 }, kind: 'reps', was: 'was 40 lb × 8' });
  });

  it("isn't a best with more reps at a lighter weight than they were done at", () => {
    // 11 reps at 35 beats 35 × 10, but only the sets at 35 or heavier count: 40 × 8 and 45 × 6 have fewer reps.
    expect(bestOf({ w: 35, r: 11 }, before)?.kind).toBe('reps');
    expect(bestOf({ w: 30, r: 10 }, before)).toBeNull();
  });

  it("isn't a best when it only matches", () => {
    expect(bestOf({ w: 45, r: 6 }, before)).toBeNull();
    expect(bestOf({ w: 40, r: 8 }, before)).toBeNull();
  });

  it('without a weight, is a best with more reps than ever without one', () => {
    const bw = [
      { w: null, r: 10 },
      { w: null, r: 8 },
    ];
    expect(bestOf({ w: null, r: 12 }, bw)).toEqual({ s: { w: null, r: 12 }, kind: 'bodyweight', was: 'was 10 reps' });
    expect(bestOf({ w: null, r: 10 }, bw)).toBeNull();
  });
});

describe('bestIn: one moment per exercise per workout (rule 35)', () => {
  const before = [{ w: 40, r: 8 }];

  it('takes the biggest of the sets that are bests', () => {
    const b = bestIn(
      [
        { w: 45, r: 8 },
        { w: 50, r: 5 },
        { w: 40, r: 9 },
      ],
      before,
    );
    expect(b?.set).toBe(1);
    expect(b?.s).toEqual({ w: 50, r: 5 });
  });

  it('keeps the first of equals', () => {
    expect(bestIn([{ w: 45, r: 8 }, { w: 45, r: 8 }], before)?.set).toBe(0);
  });

  it('is null with no best', () => {
    expect(bestIn([{ w: 40, r: 8 }], before)).toBeNull();
  });
});

describe('bestsIn', () => {
  it("counts each side on its own, by its exact name", () => {
    const logged = { 'Lunge · Left': [{ w: 30, r: 8 }], 'Lunge · Right': [{ w: 30, r: 8 }] };
    const before = { 'Lunge · Left': [{ w: 25, r: 8 }], 'Lunge · Right': [{ w: 30, r: 8 }] };
    expect(Object.keys(bestsIn(logged, before))).toEqual(['Lunge · Left']);
  });
});

describe('how a best is said', () => {
  it('on the Finish sheet', () => {
    expect(bestValue({ set: 0, s: { w: 50, r: 8 }, kind: 'heavier', was: 'was 45 lb' })).toBe('50 lb × 8');
    expect(bestValue({ set: 0, s: { w: 45, r: 10 }, kind: 'reps', was: 'was 45 lb × 8' })).toBe('45 lb × 10 reps');
    expect(bestValue({ set: 0, s: { w: null, r: 12 }, kind: 'bodyweight', was: 'was 10 reps' })).toBe('12 reps');
  });

  it('to a screen reader', () => {
    expect(bestSpoken({ set: 0, s: { w: 50, r: 8 }, kind: 'heavier', was: 'was 45 lb' })).toBe('New best, 50 pounds for 8, was 45 lb');
    expect(bestSpoken({ set: 0, s: { w: null, r: 12 }, kind: 'bodyweight', was: 'was 10 reps' })).toBe('New best, 12 reps, was 10 reps');
  });
});
