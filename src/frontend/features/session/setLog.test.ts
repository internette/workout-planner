import { doneLine, heaviest, historyFor, lastTimeLine, offPlan, planSet, setLabel, startSet, typedSet } from './setLog';

// docs/specs/live-workout.md, "The set card" (rules 9, 12, 13) and "Logging and changing sets" (rule 27).

describe('planSet', () => {
  it('reads weight and reps off the plan', () => {
    expect(planSet({ sets: '3 × 8', weight: '40 lb' })).toEqual({ w: 40, r: 8 });
  });

  it('has no weight for bodyweight or a band', () => {
    expect(planSet({ sets: '3 × 12', weight: 'body' })).toEqual({ w: null, r: 12 });
    expect(planSet({ sets: '3 × 12', weight: '—' })).toEqual({ w: null, r: 12 });
  });

  it('has no reps for a timed set', () => {
    expect(planSet({ sets: '3 × 45 sec', weight: 'body' })).toEqual({ w: null, r: null });
  });

  it('keeps half pounds', () => {
    expect(planSet({ sets: '3 × 8', weight: '22.5 lb' }).w).toBe(22.5);
  });
});

describe('startSet: where the next set starts (rule 27)', () => {
  const e = { sets: '3 × 8', weight: '40 lb' };

  it('starts from the plan with nothing done yet', () => {
    expect(startSet(e, [])).toEqual({ w: 40, r: 8 });
  });

  it('carries on from the last set done, so a lighter first set carries on', () => {
    expect(startSet(e, [{ w: 35, r: 8 }])).toEqual({ w: 35, r: 8 });
    expect(startSet(e, [{ w: 35, r: 8 }, { w: 30, r: 6 }])).toEqual({ w: 30, r: 6 });
  });

  it("doesn't add a weight the plan doesn't have", () => {
    expect(startSet({ sets: '3 × 12', weight: 'body' }, [{ w: 10, r: 10 }])).toEqual({ w: null, r: 10 });
  });
});

describe('typedSet', () => {
  it('reads the two boxes', () => {
    expect(typedSet({ w: 40, r: 8 }, '45', '6')).toEqual({ w: 45, r: 6 });
  });

  it('keeps a bodyweight set without a weight when its box is left empty', () => {
    expect(typedSet({ w: null, r: 10 }, '', '12')).toEqual({ w: null, r: 12 });
  });

  it('ignores stray characters', () => {
    expect(typedSet({ w: 40, r: 8 }, '45 lb', '8x')).toEqual({ w: 45, r: 8 });
  });
});

describe('labels', () => {
  it('says a set in a few characters, as on the card ("40 lb × 8")', () => {
    expect(setLabel({ w: 40, r: 8 })).toBe('40 lb × 8');
    expect(setLabel({ w: null, r: 8 })).toBe('8 reps');
    expect(setLabel({ w: 40, r: null })).toBe('40 lb');
  });

  it("lists an exercise's sets done", () => {
    expect(doneLine([{ w: 40, r: 8 }, { w: 35, r: 8 }])).toBe('did 40 × 8, 35 × 8');
    expect(doneLine([{ w: null, r: 8 }, { w: null, r: 6 }])).toBe('did 8, 6 reps');
    expect(doneLine([{ w: 40, r: null }, { w: 40, r: null }])).toBe('did 40, 40 lb');
    expect(doneLine([])).toBe('');
  });

  it('finds the heaviest set', () => {
    expect(heaviest([{ w: 40, r: 8 }, { w: 50, r: 5 }, { w: null, r: 10 }])).toBe(50);
    expect(heaviest([{ w: null, r: 10 }])).toBeNull();
    expect(heaviest(undefined)).toBeNull();
  });
});

describe('offPlan: a likely typo (rule 13)', () => {
  const plan = { w: 40, r: 8 };

  it('flags more than double the plan', () => {
    expect(offPlan({ w: 85, r: 8 }, plan)).toBe('85 lb is more than double the plan’s 40 lb.');
    expect(offPlan({ w: 400, r: 8 }, plan)).toBe('400 lb is 10 times the plan’s 40 lb.');
  });

  it('flags under half the plan', () => {
    expect(offPlan({ w: 15, r: 8 }, plan)).toBe('15 lb is under half the plan’s 40 lb.');
  });

  it("doesn't flag anything from half to double", () => {
    [20, 35, 40, 60, 80].forEach((w) => expect(offPlan({ w, r: 8 }, plan)).toBe(''));
  });

  it("doesn't flag with no weight to compare", () => {
    expect(offPlan({ w: null, r: 8 }, plan)).toBe('');
    expect(offPlan({ w: 40, r: 8 }, { w: null, r: 8 })).toBe('');
  });
});

describe('lastTimeLine (rule 12)', () => {
  const entries = [
    { iso: '2025-12-20', av: { id: 'a' } },
    { iso: '2026-11-21', av: { id: 'b' } },
    { iso: '2026-11-28', av: { id: 'c' } },
    { iso: '2026-12-05', av: { id: 'd' } },
    { iso: '2026-12-11', av: { id: 'today' } },
  ];
  const setLog = {
    a: { Squat: [{ w: 30, r: 8 }] },
    b: { Squat: [{ w: 40, r: 8 }] },
    c: { Squat: [{ w: 45, r: 8 }, { w: 45, r: 8 }, { w: 40, r: 6 }] },
    today: { Squat: [{ w: 50, r: 8 }] },
  };

  it('shows the sets from the latest earlier session of that exercise', () => {
    expect(lastTimeLine(entries, setLog, 'today', 'Squat', '2026-12-11')).toBe('Last time, Nov 28: 45 × 8, 45 × 8, 40 × 6');
  });

  it('looks before the session on screen, not before today', () => {
    expect(lastTimeLine(entries, setLog, 'c', 'Squat', '2026-12-11')).toBe('Last time, Nov 21: 40 × 8');
  });

  it('names the year when it was another year', () => {
    expect(lastTimeLine(entries, setLog, 'b', 'Squat', '2026-12-11')).toBe('Last time, Dec 20, 2025: 30 × 8');
  });

  it("is empty when the exercise wasn't logged before", () => {
    expect(lastTimeLine(entries, setLog, 'today', 'Row', '2026-12-11')).toBe('');
  });

  it('counts each side on its own', () => {
    const log = { c: { 'Lunge · Left': [{ w: 20, r: 8 }] } };
    expect(lastTimeLine(entries, log, 'today', 'Lunge · Right', '2026-12-11')).toBe('');
    expect(lastTimeLine(entries, log, 'today', 'Lunge · Left', '2026-12-11')).toBe('Last time, Nov 28: 20 × 8');
  });
});

describe('historyFor', () => {
  const entries = [
    { iso: '2026-11-28', av: { id: 'c' } },
    { iso: '2026-12-05', av: { id: 'd' } },
    { iso: '2026-12-20', av: { id: 'ahead' } },
  ];

  it('lists every session the exercise was logged in, newest first, with its heaviest set', () => {
    const log = { c: { Squat: [{ w: 45, r: 8 }] }, d: { squat: [{ w: 50, r: 5 }, { w: 40, r: 8 }] }, ahead: { Squat: [{ w: 60, r: 5 }] } };
    expect(historyFor(entries, log, 'Squat', '2026-12-11')).toEqual([
      { iso: '2026-12-05', when: 'Dec 5', line: '50 × 5, 40 × 8', top: 50 },
      { iso: '2026-11-28', when: 'Nov 28', line: '45 × 8', top: 45 },
    ]);
  });

  it('puts both sides in one line', () => {
    const log = { c: { 'Lunge · Right': [{ w: 20, r: 8 }], 'Lunge · Left': [{ w: 25, r: 8 }] } };
    expect(historyFor(entries, log, 'Lunge', '2026-12-11')).toEqual([{ iso: '2026-11-28', when: 'Nov 28', line: 'Left 25 × 8 · Right 20 × 8', top: 25 }]);
  });
});
