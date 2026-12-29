import { holdsWeight, weightSteps, weightStepsText, type LiftSession } from './progression';

// docs/specs/coach.md, "Going up in weight" (rules 49 to 51): after a step up in weight the reps drop and build back
// up at the new weight. 60 lb × 12 then 70 lb × 9 is progress, and the next weeks stay at 70 lb.

const set = (w: number, r: number) => ({ w, r });
const pulldown = (iso: string, w: number, reps: number[]): LiftSession => ({ iso, name: 'Lat Pulldown', sets: reps.map((r) => set(w, r)) });

// Antoinette's case: 60 lb × 12 for 3 sets, then two weeks at 70 lb × 9.
const steppedUp = [
  pulldown('2026-12-01', 60, [12, 12, 12]),
  pulldown('2026-12-08', 70, [9, 9, 9]),
  pulldown('2026-12-15', 70, [9, 9, 9]),
];

describe('weightSteps: spotting a step up in weight (rule 49)', () => {
  it('finds 60 lb × 12 then 70 lb × 9 as building back up toward 12 at 70 lb', () => {
    expect(weightSteps(steppedUp)).toEqual([
      { name: 'Lat Pulldown', from: 60, fromReps: [12, 12, 12], to: 70, since: '2026-12-08', repsSince: [[9, 9, 9], [9, 9, 9]], target: 12, ready: false, stalled: false },
    ]);
  });

  it('is ready for the next step once every set at the new weight is back to the old reps', () => {
    const [step] = weightSteps([...steppedUp, pulldown('2026-12-22', 70, [12, 12, 12])]);
    expect(step.ready).toBe(true);
    // Not every set yet.
    expect(weightSteps([...steppedUp, pulldown('2026-12-22', 70, [12, 12, 10])])[0].ready).toBe(false);
  });

  it('reads sessions in date order, whatever order they come in', () => {
    expect(weightSteps([...steppedUp].reverse())[0]).toMatchObject({ from: 60, to: 70 });
  });

  it('uses the heaviest weight of each session and the reps done at it', () => {
    const warmedUp: LiftSession = { iso: '2026-12-08', name: 'Lat Pulldown', sets: [set(40, 15), set(70, 9), set(70, 8)] };
    expect(weightSteps([steppedUp[0], warmedUp])[0]).toMatchObject({ to: 70, repsSince: [[9, 8]] });
  });

  it('finds nothing when the weight stayed the same or went down', () => {
    expect(weightSteps([pulldown('2026-12-01', 60, [12]), pulldown('2026-12-08', 60, [12])])).toEqual([]);
    expect(weightSteps([pulldown('2026-12-01', 70, [9]), pulldown('2026-12-08', 60, [12])])).toEqual([]);
    expect(weightSteps([pulldown('2026-12-01', 60, [12])])).toEqual([]);
  });

  it('skips sets logged without a weight or reps', () => {
    expect(weightSteps([{ iso: '2026-12-01', name: 'Plank', sets: [{ w: null, r: null }] }])).toEqual([]);
  });
});

describe('holdsWeight: the app keeps the new weight while reps build back up (rules 50 and 51)', () => {
  const [building] = weightSteps(steppedUp);

  it('drops going lighter or heavier while building back up', () => {
    expect(holdsWeight(building, 'lighter')).toBe(true);
    expect(holdsWeight(building, 'heavier')).toBe(true);
  });

  it('keeps more reps, keep and the rest', () => {
    expect(holdsWeight(building, 'more_reps')).toBe(false);
    expect(holdsWeight(building, 'keep')).toBe(false);
    expect(holdsWeight(building, 'swap')).toBe(false);
  });

  it('lets going heavier through once ready for the next step', () => {
    const [ready] = weightSteps([...steppedUp, pulldown('2026-12-22', 70, [12, 12, 12])]);
    expect(holdsWeight(ready, 'heavier')).toBe(false);
  });

  it('lets going lighter through when the best set fell under half the old reps (too big a step)', () => {
    const [tooBig] = weightSteps([steppedUp[0], pulldown('2026-12-08', 70, [5, 4, 4])]);
    expect(holdsWeight(tooBig, 'lighter')).toBe(false);
    // Exactly half still counts as building.
    const [half] = weightSteps([steppedUp[0], pulldown('2026-12-08', 70, [6, 5, 5])]);
    expect(holdsWeight(half, 'lighter')).toBe(true);
  });
});

describe('weightStepsText: what the coach is told (rule 49)', () => {
  it('says nothing when there are no steps', () => {
    expect(weightStepsText([])).toBe('');
  });

  it('lists a lift building back up, and one ready for the next step', () => {
    const text = weightStepsText(weightSteps(steppedUp));
    expect(text).toContain('## Going up in weight');
    expect(text).toContain('Lat Pulldown: 60 lb (12, 12, 12) went up to 70 lb on 2026-12-08');
    expect(text).toContain('Building back up toward 12 at 70 lb');
    const ready = weightStepsText(weightSteps([...steppedUp, pulldown('2026-12-22', 70, [12, 12, 12])]));
    expect(ready).toContain('Ready for the next step');
  });
});

describe('stalled: no rep gained at the new weight for three weeks (rule 51)', () => {
  const weeks = (reps: number[][]) =>
    weightSteps([
      steppedUp[0],
      ...reps.map((r, i) => pulldown(new Date(Date.UTC(2026, 11, 8 + 7 * i)).toISOString().slice(0, 10), 70, r)),
    ])[0];

  it('stalls after three weeks at 70 lb × 9 with no rep gained', () => {
    expect(weeks([[9, 9, 9], [9, 9, 9], [9, 9, 9]]).stalled).toBe(false); // two weeks
    expect(weeks([[9, 9, 9], [9, 9, 9], [9, 9, 9], [9, 9, 9]]).stalled).toBe(true); // three weeks
  });

  it('counts from the last workout where the reps went up', () => {
    expect(weeks([[9, 9, 9], [10, 9, 9], [10, 9, 9], [10, 9, 9]]).stalled).toBe(false);
    expect(weeks([[9, 9, 9], [10, 9, 9], [10, 9, 9], [10, 9, 9], [10, 10, 9]]).stalled).toBe(true);
  });

  it('is never stalled once ready', () => {
    expect(weeks([[9, 9, 9], [9, 9, 9], [9, 9, 9], [12, 12, 12]]).stalled).toBe(false);
  });

  it('lets a smaller step through, no lower than the old weight, and still never heavier', () => {
    const stalled = weeks([[9, 9, 9], [9, 9, 9], [9, 9, 9], [9, 9, 9]]);
    expect(holdsWeight(stalled, 'lighter', 65)).toBe(false);
    expect(holdsWeight(stalled, 'lighter', 60)).toBe(false);
    expect(holdsWeight(stalled, 'lighter', 55)).toBe(true);
    expect(holdsWeight(stalled, 'lighter', null)).toBe(true);
    expect(holdsWeight(stalled, 'heavier', 80)).toBe(true);
    // Not stalled yet: 65 lb is still dropped.
    expect(holdsWeight(weeks([[9, 9, 9], [9, 9, 9]]), 'lighter', 65)).toBe(true);
  });

  it('tells the coach a smaller step is the usual fix', () => {
    expect(weightStepsText([weeks([[9, 9, 9], [9, 9, 9], [9, 9, 9], [9, 9, 9]])])).toContain('Stalled: no rep gained at 70 lb in 3 weeks');
  });
});
