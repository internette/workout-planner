import { readEdit } from './editBody';

// docs/specs/workout-editor.md, rules 30–33, and docs/specs/phone-app.md: what the phone's Edit may send. Only an
// exercise's own fields go through; anything malformed is turned away.

const today = '2027-01-01';
const edit = {
  entryId: 'e1',
  workoutId: 'w1',
  exercises: {
    update: [{ id: 'x1', patch: { weight: '45 lb', id: 'sneaky', builtin: true } }],
    removeIds: ['x2'],
    add: [{ id: 'old', name: 'Fly', sets: '3 × 10', weight: '', rest: '60 sec', i: 'dumbbell', areas: ['Chest'], muscles: null }],
    order: ['Bench Press', 'Fly'],
  },
  durationMinutes: 45,
};

describe("the phone's Edit", () => {
  it('reads a save, keeping only what an exercise has', () => {
    const a = readEdit({ do: 'save', edit, mode: 'session', todayIso: today });
    expect(a).toEqual({
      do: 'save',
      mode: 'session',
      todayIso: today,
      plan: null,
      copy: null,
      edit: {
        entryId: 'e1',
        workoutId: 'w1',
        exercises: {
          update: [{ id: 'x1', patch: { weight: '45 lb' } }],
          removeIds: ['x2'],
          add: [{ name: 'Fly', sets: '3 × 10', weight: '', rest: '60 sec', i: 'dumbbell', areas: ['Chest'], muscles: null }],
          order: ['Bench Press', 'Fly'],
        },
        repeatDates: [],
        durationMinutes: 45,
      },
    });
  });

  it('takes a change of kind or warm-up, as true or false only', () => {
    expect(readEdit({ do: 'save', edit: { ...edit, warmup: true, stretch: false, yoga: true }, mode: 'session', todayIso: today })).toMatchObject({ edit: { warmup: true, stretch: false, yoga: true } });
    expect(readEdit({ do: 'save', edit: { ...edit, yoga: 'yes' }, mode: 'session', todayIso: today })).toBeNull();
  });

  it('takes days to copy to, with what you did when asked', () => {
    const copy = { dates: ['2027-01-06', '2027-01-06', '2027-01-08'], changes: [{ name: 'Row', sets: '3 × 10', weight: '50 lb' }] };
    expect(readEdit({ do: 'save', edit, mode: 'plain', todayIso: today, copy })).toMatchObject({ copy: { dates: ['2027-01-06', '2027-01-08'], changes: copy.changes } });
    expect(readEdit({ do: 'save', edit, mode: 'session', todayIso: today })).toMatchObject({ copy: null });
    expect(readEdit({ do: 'save', edit, mode: 'session', todayIso: today, copy: { dates: ['soon'], changes: [] } })).toBeNull();
    expect(readEdit({ do: 'save', edit, mode: 'session', todayIso: today, copy: { dates: [], changes: [] } })).toBeNull();
  });

  it('takes Repeat weekly’s dates and weekdays (workout editor spec, rule 21)', () => {
    const repeat = { repeatDates: ['2027-01-14', '2027-01-07', '2027-01-07'], repeatDays: [4, 2] };
    expect(readEdit({ do: 'save', edit: { ...edit, ...repeat }, mode: 'plain', todayIso: today })).toMatchObject({
      edit: { repeatDates: ['2027-01-07', '2027-01-14'], repeatDays: [2, 4] },
    });
    expect(readEdit({ do: 'save', edit: { ...edit, repeatDates: ['soon'] }, mode: 'plain', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, repeatDates: ['2027-01-07'], repeatDays: [9] }, mode: 'plain', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, repeatDays: [2] }, mode: 'plain', todayIso: today })).toBeNull();
  });

  it('takes a ride’s plan and what was ridden, as plain figures only (workout editor spec, rule 30)', () => {
    const ride = { dist: '24.5', elev: '1200', zone: 'Endurance', minutes: 80, run: false };
    const actual = { dist: '20', elev: '900', minutes: 70 };
    expect(readEdit({ do: 'save', edit: { ...edit, ride, actual }, mode: 'update', todayIso: today })).toMatchObject({ edit: { ride, actual } });
    expect(readEdit({ do: 'save', edit: { ...edit, ride: { ...ride, dist: 'far' } }, mode: 'update', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, ride: { ...ride, minutes: -5 } }, mode: 'update', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, actual: { dist: '1', elev: '', minutes: 1.5 } }, mode: 'session', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit, mode: 'session', todayIso: today })).not.toHaveProperty('edit.ride');
  });

  it('takes a new name and notes', () => {
    expect(readEdit({ do: 'save', edit: { ...edit, name: 'Push day A', notes: 'Slow' }, mode: 'update', todayIso: today })).toMatchObject({ edit: { name: 'Push day A', notes: 'Slow' } });
  });

  it("carries a program session's weights only with This workout and later ones", () => {
    const plan = { runId: 'r1', weights: [{ name: 'Bench Press', weight: '45 lb', from: '40 lb' }] };
    expect(readEdit({ do: 'save', edit, mode: 'update', todayIso: today, plan })).toMatchObject({ plan });
    expect(readEdit({ do: 'save', edit, mode: 'session', todayIso: today, plan })).toBeNull();
  });

  it('reads the counts for the question', () => {
    expect(readEdit({ do: 'scope', workoutId: 'w1', entryId: 'e1', todayIso: today })).toEqual({ do: 'scope', workoutId: 'w1', entryId: 'e1', todayIso: today });
    expect(readEdit({ do: 'planScope', runId: 'r1', entryId: 'e1', todayIso: today, weights: [{ name: 'Row', weight: '50 lb' }] })).toMatchObject({ do: 'planScope' });
    expect(readEdit({ do: 'planScope', runId: 'r1', entryId: 'e1', todayIso: today, weights: [] })).toBeNull();
  });

  it('reads new exercises for the Spellbook, whole ones only', () => {
    const fly = { name: 'Cable Fly', sets: '3 × 10', weight: '—', rest: '60 sec', i: 'h', areas: ['Chest'], equipment: ['Cable machine'], muscles: null, id: 'x' };
    expect(readEdit({ do: 'spellbook', exercises: [fly], todayIso: today })).toEqual({ do: 'spellbook', todayIso: today, exercises: [{ name: 'Cable Fly', sets: '3 × 10', weight: '—', rest: '60 sec', i: 'h', areas: ['Chest'], equipment: ['Cable machine'], muscles: null }] });
    expect(readEdit({ do: 'spellbook', exercises: [], todayIso: today })).toBeNull();
    expect(readEdit({ do: 'spellbook', exercises: [{ name: 'Fly' }], todayIso: today })).toBeNull();
    expect(readEdit({ do: 'spellbook', exercises: Array(21).fill(fly), todayIso: today })).toBeNull();
  });

  it('reads the exercise page’s saves: the upcoming count, a new exercise, an update and a delete', () => {
    const fly = { name: 'Cable Fly', sets: '3 × 10', weight: '—', rest: '60 sec', i: 'h', areas: ['Chest'], equipment: ['Cable machine'], muscles: null, id: 'x' };
    expect(readEdit({ do: 'upcoming', workoutId: 'w1', todayIso: today })).toEqual({ do: 'upcoming', workoutId: 'w1', todayIso: today });
    const clean = { name: 'Cable Fly', sets: '3 × 10', weight: '—', rest: '60 sec', i: 'h', areas: ['Chest'], equipment: ['Cable machine'], muscles: null };
    expect(readEdit({ do: 'exercise', id: null, exercise: fly, todayIso: today })).toEqual({ do: 'exercise', id: null, exercise: clean, todayIso: today });
    expect(readEdit({ do: 'exercise', id: 'x1', exercise: fly, todayIso: today })).toEqual({ do: 'exercise', id: 'x1', exercise: clean, todayIso: today });
    expect(readEdit({ do: 'exercise', id: 'x1', exercise: { name: 'Fly' }, todayIso: today })).toBeNull();
    expect(readEdit({ do: 'exercise', id: '', exercise: fly, todayIso: today })).toBeNull();
    expect(readEdit({ do: 'exerciseDelete', id: 'x1', todayIso: today })).toEqual({ do: 'exerciseDelete', id: 'x1', todayIso: today });
    expect(readEdit({ do: 'exerciseDelete', todayIso: today })).toBeNull();
  });

  it('takes an edit to a saved workout with no session only as an update or a new workout (workout editor spec, rule 32)', () => {
    const bare = { ...edit, entryId: '' };
    expect(readEdit({ do: 'save', edit: { ...bare, name: 'Pull Day B' }, mode: 'new', todayIso: today })).toMatchObject({ do: 'save', mode: 'new', edit: { entryId: '', name: 'Pull Day B' } });
    expect(readEdit({ do: 'save', edit, mode: 'new', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: bare, mode: 'update', upcoming: false, todayIso: today })).toMatchObject({ do: 'save', edit: { entryId: '' }, upcoming: false });
    expect(readEdit({ do: 'save', edit: bare, mode: 'session', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: bare, mode: 'plain', todayIso: today })).toBeNull();
  });

  it('keeps “Also update upcoming sessions” when it’s turned off', () => {
    expect(readEdit({ do: 'save', edit, mode: 'update', upcoming: false, todayIso: today })).toMatchObject({ do: 'save', upcoming: false });
    expect(readEdit({ do: 'save', edit, mode: 'update', todayIso: today })).not.toHaveProperty('upcoming');
    expect(readEdit({ do: 'save', edit, mode: 'update', upcoming: 'no', todayIso: today })).toBeNull();
  });

  it('turns away anything malformed', () => {
    expect(readEdit(null)).toBeNull();
    expect(readEdit({ do: 'save', edit, mode: 'everything', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit, mode: 'session', todayIso: 'soon' })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, name: '' }, mode: 'session', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, notes: 'x'.repeat(2001) }, mode: 'session', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'save', edit: { ...edit, moveTo: 'Tuesday' }, mode: 'plain', todayIso: today })).toBeNull();
    const noName = { ...edit, exercises: { ...edit.exercises, add: [{ sets: '3 × 10', weight: '', rest: '60 sec' }] } };
    expect(readEdit({ do: 'save', edit: noName, mode: 'session', todayIso: today })).toBeNull();
    const empty = { ...edit, exercises: { ...edit.exercises, update: [{ id: 'x1', patch: { id: 'x9' } }] } };
    expect(readEdit({ do: 'save', edit: empty, mode: 'session', todayIso: today })).toBeNull();
    const long = { ...edit, exercises: { ...edit.exercises, update: [{ id: 'x1', patch: { sets: 'x'.repeat(41) } }] } };
    expect(readEdit({ do: 'save', edit: long, mode: 'session', todayIso: today })).toBeNull();
  });

  it('reads a new workout: its exercises whole, its days, its weekdays, nothing else (rules 1–6, 21–22)', () => {
    const workout = {
      name: ' Pull day ',
      isRide: false,
      durationMinutes: 40,
      ride: null,
      icon: null,
      iconColor: null,
      exercises: [{ name: 'Row', sets: '3 × 10', weight: '40 lb', rest: '90 sec', i: '', areas: ['Back'], id: 'sneaky' }],
      dates: ['2027-01-07', '2027-01-05', '2027-01-05'],
      repeatDays: [4, 2],
      notes: '',
      done: false,
      sneaky: true,
    };
    expect(readEdit({ do: 'create', todayIso: today, workout })).toEqual({
      do: 'create',
      todayIso: today,
      workout: {
        name: 'Pull day',
        isRide: false,
        durationMinutes: 40,
        ride: null,
        icon: null,
        iconColor: null,
        exercises: [{ name: 'Row', sets: '3 × 10', weight: '40 lb', rest: '90 sec', i: '', areas: ['Back'] }],
        dates: ['2027-01-05', '2027-01-07'],
        repeatDays: [2, 4],
        notes: '',
      },
    });
    // Saved only: no days.
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, dates: [], repeatDays: [] } })).not.toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, dates: [], repeatDays: [2] } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, exercises: [] } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, isRide: true } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, repeatDays: [7] } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, name: '  ' } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...workout, stretch: true, yoga: true } })).toBeNull();
  });

  it('reads a new ride or run: its plan and no exercises (rules 1 and 42)', () => {
    const ride = { name: 'Long ride', isRide: true, durationMinutes: 90, ride: { dist: '24.5', elev: '1200', zone: 'Tempo', run: false }, icon: 'bike', iconColor: null, exercises: [], dates: ['2027-01-05'], repeatDays: [], notes: '' };
    expect(readEdit({ do: 'create', todayIso: today, workout: ride })).toMatchObject({ workout: { isRide: true, durationMinutes: 90, ride: { dist: '24.5', elev: '1200', zone: 'Tempo', run: false }, exercises: [] } });
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...ride, ride: null } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...ride, ride: { ...ride.ride, dist: 'far' } } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...ride, exercises: [{ name: 'Row', sets: '3 × 10' }] } })).toBeNull();
    expect(readEdit({ do: 'create', todayIso: today, workout: { ...ride, warmup: true } })).toBeNull();
  });

  it("reads a saved workout's Delete workout and a built-in's Copy (spellbook spec, rules 17 and 18)", () => {
    expect(readEdit({ do: 'workoutAhead', workoutId: 'w1', todayIso: today })).toEqual({ do: 'workoutAhead', workoutId: 'w1', todayIso: today });
    expect(readEdit({ do: 'workoutDelete', workoutId: 'w1', removeUpcoming: false, todayIso: today })).toEqual({ do: 'workoutDelete', workoutId: 'w1', removeUpcoming: false, todayIso: today });
    expect(readEdit({ do: 'workoutDelete', workoutId: 'w1', todayIso: today })).toBeNull();
    expect(readEdit({ do: 'copyBuiltin', workoutId: 'bw1', todayIso: today })).toEqual({ do: 'copyBuiltin', workoutId: 'bw1', todayIso: today });
    expect(readEdit({ do: 'copyBuiltin', workoutId: '', todayIso: today })).toBeNull();
  });
});
