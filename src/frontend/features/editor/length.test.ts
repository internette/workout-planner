import { editedMinutes, setChangeMinutes } from './length';

// docs/specs/workout-editor.md, rule 15: a lift's length follows its exercises, about ten minutes each, at least
// twenty; more or fewer sets move it too (about 40 seconds of work per set plus rest). A length set by hand keeps its
// difference. Warm-ups, stretches and yoga get a fresh estimate.

const ex = (name: string, sets = '3 × 8', rest = '60 sec', id?: string) => ({ id, name, sets, rest });
const four = [ex('Squat'), ex('Lunge'), ex('Curl'), ex('Row')];

describe('a new workout', () => {
  it('takes about ten minutes an exercise, at least twenty', () => {
    expect(editedMinutes({ before: [], now: four, baseMin: 0, fresh: true, quick: false })).toBe(40);
    expect(editedMinutes({ before: [], now: four.slice(0, 1), baseMin: 0, fresh: true, quick: false })).toBe(20);
  });

  it('is quicker for a warm-up, stretch or yoga flow', () => {
    expect(editedMinutes({ before: [], now: four, baseMin: 0, fresh: true, quick: true })).toBe(8);
  });
});

describe('an edit', () => {
  it('adds ten minutes an exercise added, and keeps a length set by hand', () => {
    // Set by hand to 55 with four exercises; a fifth makes it 65, not 50.
    expect(editedMinutes({ before: four, now: [...four, ex('Press')], baseMin: 55, fresh: false, quick: false })).toBe(65);
  });

  it('takes ten off for one taken out, but never under twenty', () => {
    expect(editedMinutes({ before: four, now: four.slice(0, 3), baseMin: 55, fresh: false, quick: false })).toBe(45);
    expect(editedMinutes({ before: four, now: four.slice(0, 1), baseMin: 30, fresh: false, quick: false })).toBe(20);
  });

  it('moves with the sets: about 40 seconds of work plus the rest for each', () => {
    // Two more sets with 60 sec rest: 2 × 100 sec, a little over 3 minutes, so 40 rounds to 45.
    const more = [ex('Squat', '5 × 8'), ...four.slice(1)];
    expect(setChangeMinutes(four, more)).toBeCloseTo(200 / 60);
    expect(editedMinutes({ before: four, now: more, baseMin: 40, fresh: false, quick: false })).toBe(45);
  });

  it('matches an exercise by its row, so one relabeled Left is still itself', () => {
    const before = [ex('Pallof Press', '3 × 8', '60 sec', 'e1')];
    const now = [ex('Pallof Press · Left', '4 × 8', '60 sec', 'e1')];
    expect(setChangeMinutes(before, now)).toBeCloseTo(100 / 60);
  });

  it('starts again from scratch when it becomes a warm-up, stretch or yoga', () => {
    expect(editedMinutes({ before: four, now: four, baseMin: 55, fresh: true, quick: true })).toBe(8);
  });
});
