import { estimateMinutes, exerciseRow, fmtSets, fmtWeight, freeName, nameKey, parseSets, parseWeight, toExercise, entryPatch, workoutPatch } from './convert';

// Converting between the database's columns and what the screens show ("3 × 8", "95 lb", "3 × 45 sec").

describe('sets', () => {
  it('writes sets, reps and holds', () => {
    expect(fmtSets(3, 8)).toBe('3 × 8');
    expect(fmtSets(3, null, 45)).toBe('3 × 45 sec');
    expect(fmtSets(2, null)).toBe('2 sets');
    expect(fmtSets(1, null)).toBe('1 set');
    expect(fmtSets(null, null)).toBe('—');
  });

  it('reads them back', () => {
    expect(parseSets('3 × 8')).toEqual({ sets: 3, reps: 8, hold: null });
    expect(parseSets('3 × 45 sec')).toEqual({ sets: 3, reps: null, hold: 45 });
    expect(parseSets('2 sets')).toEqual({ sets: 2, reps: null, hold: null });
    expect(parseSets('—')).toBeNull();
  });
});

describe('weight', () => {
  it('reads pounds, kilos and bodyweight', () => {
    expect(parseWeight('95 lb')).toEqual({ value: 95, unit: 'lb' });
    expect(parseWeight('95 lbs')).toEqual({ value: 95, unit: 'lb' });
    expect(parseWeight('40 kg')).toEqual({ value: 40, unit: 'kg' });
    expect(parseWeight('22.5')).toEqual({ value: 22.5, unit: 'lb' });
    expect(parseWeight('body')).toEqual({ value: null, unit: 'body' });
    expect(parseWeight('—')).toEqual({ value: null, unit: null });
  });

  it('writes it back', () => {
    expect(fmtWeight(95, 'lb')).toBe('95 lb');
  });
});

describe('an exercise row and back', () => {
  const row = { id: 'e1', name: 'Squat', sets: 3, reps: 8, weight_value: 95, weight_unit: 'lb', rest_seconds: 90, icon: 'h', target_areas: ['Legs'], equipment: ['Barbell'] };

  it('reads a row', () => {
    expect(toExercise(row)).toEqual({ id: 'e1', name: 'Squat', sets: '3 × 8', weight: '95 lb', rest: '90 sec', i: 'h', areas: ['Legs'], equipment: ['Barbell'] });
  });

  it('round-trips', () => {
    expect(exerciseRow(toExercise(row))).toMatchObject({ name: 'Squat', sets: 3, reps: 8, weight_value: 95, weight_unit: 'lb', rest_seconds: 90, target_areas: ['Legs'], equipment: ['Barbell'] });
  });

  it('reads a band saved as the weight as a band level', () => {
    expect(toExercise({ ...row, weight_value: 2, weight_unit: 'band' })).toMatchObject({ weight: '—', band: 'Medium band' });
  });

  it('reads a hold named with its time, from before holds had their own', () => {
    expect(toExercise({ ...row, name: 'Forearm Plank (30 sec)', reps: null }).sets).toBe('3 × 30 sec');
  });

  it('leaves equipment and muscles out until their migrations have run', () => {
    const { equipment: _e, ...old } = row;
    const e = toExercise(old);
    expect(e.equipment).toBeUndefined();
    expect('muscles' in e).toBe(false);
    expect(exerciseRow(e)).not.toHaveProperty('equipment');
    expect(exerciseRow(e)).not.toHaveProperty('muscles');
  });
});

describe('names', () => {
  it('compares names ignoring case and spaces around them', () => {
    expect(nameKey('  Leg Day ')).toBe('leg day');
  });

  it('finds a free name, numbered or as a copy', () => {
    const taken = new Set(['leg day', 'leg day 2', 'leg day (copy)']);
    expect(freeName('Push', taken, 'number')).toBe('Push');
    expect(freeName('Leg Day', taken, 'number')).toBe('Leg Day 3');
    expect(freeName('Leg Day', taken, 'copy')).toBe('Leg Day (copy 2)');
  });
});

describe('estimateMinutes', () => {
  it('takes about ten minutes an exercise, at least twenty; warm-ups two, at least five', () => {
    expect(estimateMinutes(1, false)).toBe(20);
    expect(estimateMinutes(5, false)).toBe(50);
    expect(estimateMinutes(1, true)).toBe(5);
    expect(estimateMinutes(6, true)).toBe(12);
  });
});

// Checked against docs/specs/workout-editor.md rule 30: a session's date and ride logged belong to the session; name,
// icon, notes and the ride plan belong to the workout (its own copy, for "Only this workout").

const base = { entryId: 's1', workoutId: 'w1', exercises: { update: [], removeIds: [], add: [] }, repeatDates: [] } as any;

describe('workoutPatch', () => {
  it('has only what changed, trimmed', () => {
    expect(workoutPatch({ ...base, name: '  Pull day  ', notes: 'Easy' })).toEqual({ name: 'Pull day', notes: 'Easy' });
  });
  it('ignores a blank name', () => {
    expect(workoutPatch({ ...base, name: '   ' })).toEqual({});
  });
});

describe('entryPatch', () => {
  it('carries a new date and the ride logged', () => {
    expect(entryPatch({ moveTo: '2027-01-02', actual: { dist: '10', elev: '', minutes: 45 } } as any)).toEqual({
      scheduled_date: '2027-01-02',
      actual_distance_miles: 10,
      actual_elevation_ft: null,
      actual_minutes: 45,
    });
  });
  it('is empty when neither changed', () => {
    expect(entryPatch({} as any)).toEqual({});
  });
});
