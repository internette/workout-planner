import { canDo, emptyListText, exerciseMatches, inKind, workoutMatches, type SpellbookFilter } from './filter';

// docs/specs/spellbook.md, Lists: kinds (rule 2), search and filter (rule 4), target areas and equipment (rule 5).

const none: SpellbookFilter = { q: '', areas: [], equipment: [], kind: 'all' };
const f = (over: Partial<SpellbookFilter>) => ({ ...none, ...over });

const legDay = { name: 'Leg Day', areas: ['Legs'], exercises: ['Squat', 'Lunge'] };
const squat = { name: 'Squat', areas: ['Legs'], equipment: ['Barbell'] };
const pushUp = { name: 'Push-up', areas: ['Chest'], equipment: [] };

describe('kinds (rule 2)', () => {
  it('lists a warm-up under Warm-ups and under its kind too', () => {
    const warmStretch = { warmup: true, stretch: true };
    expect(inKind('warmups', warmStretch)).toBe(true);
    expect(inKind('stretches', warmStretch)).toBe(true);
    expect(inKind('main', warmStretch)).toBe(false);
  });

  it('keeps Workouts to the plain ones', () => {
    expect(inKind('main', {})).toBe(true);
    expect(inKind('main', { yoga: true })).toBe(false);
    expect(inKind('all', { yoga: true })).toBe(true);
  });
});

describe('target areas (rule 5)', () => {
  it('keeps anything that targets at least one chosen area', () => {
    expect(exerciseMatches(f({ areas: ['Legs', 'Arms'] }), squat)).toBe(true);
    expect(exerciseMatches(f({ areas: ['Arms'] }), squat)).toBe(false);
  });
});

describe('equipment (rule 5)', () => {
  it('shows an exercise when it needs nothing else; bodyweight ones always', () => {
    expect(canDo(f({ equipment: ['Barbell', 'Bench'] }), squat)).toBe(true);
    expect(canDo(f({ equipment: ['Dumbbells'] }), squat)).toBe(false);
    expect(canDo(f({ equipment: ['Dumbbells'] }), pushUp)).toBe(true);
  });

  it('shows a workout when every one of its exercises does', () => {
    expect(workoutMatches(f({ equipment: ['Barbell'] }), legDay, [squat, pushUp])).toBe(true);
    expect(workoutMatches(f({ equipment: ['Dumbbells'] }), legDay, [squat, pushUp])).toBe(false);
  });
});

describe('search (rule 4)', () => {
  it('finds a workout by its name or one of its exercises', () => {
    expect(workoutMatches(f({ q: 'leg' }), legDay, [])).toBe(true);
    expect(workoutMatches(f({ q: 'lunge' }), legDay, [])).toBe(true);
    expect(workoutMatches(f({ q: 'curl' }), legDay, [])).toBe(false);
  });
});

describe('an empty list', () => {
  it('says what was searched and filtered for', () => {
    expect(emptyListText(f({ q: 'curl' }), 'Curl ', 'workouts')).toBe('No workouts match “Curl”.');
    expect(emptyListText(f({ areas: ['Legs', 'Back', 'Core'] }), '', 'exercises')).toBe('No exercises target Legs, Back or Core.');
    expect(emptyListText(f({ q: 'curl', areas: ['Legs'], equipment: ['Bench'] }), 'curl', 'exercises')).toBe(
      'No exercises match “curl” for Legs with the equipment you ticked.',
    );
  });
});
