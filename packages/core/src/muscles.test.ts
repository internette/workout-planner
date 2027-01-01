import { areaOfMuscle, guessMuscles, muscleChoice, musclesOf } from './muscles';

// docs/specs/spellbook.md and coach.md: an exercise's muscles are picked under its areas, else guessed from its name.

describe('areaOfMuscle', () => {
  it('finds the area a muscle is under', () => {
    expect(areaOfMuscle('Quads')).toBe('Legs');
    expect(areaOfMuscle('Lats')).toBe('Back');
    expect(areaOfMuscle('Nose')).toBe('');
  });
});

describe('guessMuscles', () => {
  it.each([
    ['Barbell Squat', ['Legs'], ['Quads', 'Glutes']],
    ['Romanian Deadlift', ['Legs'], ['Hamstrings', 'Glutes']],
    ['Lat Pulldown', ['Back'], ['Lats']],
    ['Bench Press', ['Chest'], ['Chest']],
    ['Lateral Raise', ['Shoulders'], ['Side delts']],
    ['Pallof Press', ['Core'], ['Obliques']],
    ['Standing Calf Raise', ['Legs'], ['Calves']],
  ])('%s works %j', (name, areas, muscles) => {
    expect(guessMuscles(name as string, areas as string[])).toEqual(muscles);
  });

  it("doesn't take a glute kickback for a triceps one", () => {
    expect(guessMuscles('Glute Kickback')).not.toContain('Triceps');
    expect(guessMuscles('Tricep Kickback')).toContain('Triceps');
  });

  it("doesn't take a rear delt fly for a chest fly", () => {
    expect(guessMuscles('Rear Delt Fly')).not.toContain('Chest');
  });

  it("doesn't take a leg curl for biceps", () => {
    expect(guessMuscles('Leg Curl')).toEqual(['Hamstrings']);
  });

  it("only guesses muscles under the exercise's own areas", () => {
    expect(guessMuscles('Hip Circle', ['Legs'])).toEqual(['Hips']);
  });

  it('ignores what is in brackets', () => {
    expect(guessMuscles('Forearm Plank (30 sec)', ['Core'])).toEqual(['Abs']);
  });
});

describe('musclesOf', () => {
  it('uses the muscles picked, under its areas', () => {
    expect(musclesOf({ name: 'Squat', areas: ['Legs'], muscles: ['Quads'] })).toEqual(['Quads']);
  });

  it("drops picked muscles outside its areas, and guesses when none are left", () => {
    expect(musclesOf({ name: 'Squat', areas: ['Legs'], muscles: ['Abs'] })).toEqual(['Quads', 'Glutes']);
  });

  it('guesses from the name when none are picked', () => {
    expect(musclesOf({ name: 'Squat', areas: ['Legs'], muscles: null })).toEqual(['Quads', 'Glutes']);
  });
});

describe('muscleChoice', () => {
  it('outlines the guess and says so, with none picked', () => {
    const c = muscleChoice('Squat', ['Legs'], null, () => undefined);
    expect(c.hint).toBe('Looks like Quads and Glutes. Tap to keep, or pick others.');
    const legs = c.groups.find((g) => g.area === 'Legs')!;
    expect(legs.chips.filter((x) => x.guess).map((x) => x.name)).toEqual(['Quads', 'Glutes']);
    expect(legs.chips.some((x) => x.on)).toBe(false);
  });

  it('shows the picked ones on, with no hint', () => {
    const c = muscleChoice('Squat', ['Legs'], ['Glutes'], () => undefined);
    expect(c.hint).toBe('');
    expect(c.groups[0].chips.filter((x) => x.on).map((x) => x.name)).toEqual(['Glutes']);
  });

  it('toggles a muscle', () => {
    const set = jest.fn();
    muscleChoice('Squat', ['Legs'], ['Glutes'], set).groups[0].chips.find((x) => x.name === 'Quads')!.toggle();
    expect(set).toHaveBeenCalledWith(['Glutes', 'Quads']);
  });

  it('has no chips for an area with one muscle', () => {
    expect(muscleChoice('Bench Press', ['Chest'], null, () => undefined).groups).toEqual([]);
  });
});
