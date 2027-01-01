import { forWorkout, oneSided, otherSide, pairName, splitSide, unlabeledPairs, withSide } from './sides';

// docs/specs/workout-editor.md and live-workout.md: an exercise done on each side is two rows, "<name> · Left" and
// "<name> · Right", told apart by name.

describe('splitSide', () => {
  it('splits a sided name into its name and side', () => {
    expect(splitSide('Single-Arm Press · Left')).toEqual({ base: 'Single-Arm Press', side: 'Left' });
    expect(splitSide('Pallof Press · Right')).toEqual({ base: 'Pallof Press', side: 'Right' });
  });

  it('leaves a name with no side as it is', () => {
    expect(splitSide('Squat')).toEqual({ base: 'Squat', side: null });
  });

  it('only treats Left and Right as sides', () => {
    expect(splitSide('Row · Heavy')).toEqual({ base: 'Row · Heavy', side: null });
  });

  it('uses the last separator', () => {
    expect(splitSide('Cable · Kneeling Chop · Left')).toEqual({ base: 'Cable · Kneeling Chop', side: 'Left' });
  });

  it('round-trips with withSide', () => {
    expect(splitSide(withSide('Lunge', 'Right'))).toEqual({ base: 'Lunge', side: 'Right' });
  });
});

describe('otherSide and pairName', () => {
  it('flips the side', () => {
    expect(otherSide('Left')).toBe('Right');
    expect(otherSide('Right')).toBe('Left');
  });

  it("names the other side's row", () => {
    expect(pairName('Row · Left')).toBe('Row · Right');
    expect(pairName('Row')).toBeNull();
  });
});

describe('oneSided', () => {
  it.each(['Single-Arm Row', 'One Leg Deadlift', 'Walking Lunges', 'Glute Kickback', 'Cable Hip Abduction', 'Bulgarian Split Squat', 'Pallof Press', 'Side Plank', 'Side-Lying Leg Raise', 'Single-Leg Calf Raise'])(
    '%s is done a side at a time',
    (name) => expect(oneSided(name)).toBe(true),
  );

  it.each(['Push-up', 'Squat', 'Bench Press', 'Plank'])('%s is not', (name) => expect(oneSided(name)).toBe(false));

  it('counts a name already labeled with a side', () => {
    expect(oneSided('Anything · Left')).toBe(true);
  });
});

describe('forWorkout', () => {
  it('adds a one-sided exercise twice, Left then Right, the second without an id', () => {
    const rows = forWorkout({ id: 'e1', name: 'Pallof Press', sets: 3 });
    expect(rows).toEqual([
      { id: 'e1', name: 'Pallof Press · Left', sets: 3 },
      { id: undefined, name: 'Pallof Press · Right', sets: 3 },
    ]);
  });

  it('adds anything else once, as it is', () => {
    const e = { id: 'e2', name: 'Squat' };
    expect(forWorkout(e)).toEqual([e]);
  });

  it('adds a row already labeled with a side once', () => {
    expect(forWorkout({ name: 'Row · Right' })).toHaveLength(1);
  });

  it('lets the "Each side" switch override the guess from the name', () => {
    expect(forWorkout({ name: 'Squat' }, true).map((r) => r.name)).toEqual(['Squat · Left', 'Squat · Right']);
    expect(forWorkout({ name: 'Pallof Press' }, false)).toHaveLength(1);
  });
});

describe('unlabeledPairs', () => {
  it('labels an old unlabeled pair Left then Right', () => {
    const sides = unlabeledPairs(['Squat', 'Pallof Press', 'Row', 'Pallof Press']);
    expect([...sides.entries()]).toEqual([
      [1, 'Left'],
      [3, 'Right'],
    ]);
  });

  it('leaves a name held once or three times alone', () => {
    expect(unlabeledPairs(['Pallof Press']).size).toBe(0);
    expect(unlabeledPairs(['Pallof Press', 'Pallof Press', 'Pallof Press']).size).toBe(0);
  });

  it('leaves a pair of two-sided exercises alone', () => {
    expect(unlabeledPairs(['Squat', 'Squat']).size).toBe(0);
  });

  it('leaves a pair alone when a sided name is already taken', () => {
    expect(unlabeledPairs(['Pallof Press', 'Pallof Press', 'Pallof Press · Left']).size).toBe(0);
  });
});
