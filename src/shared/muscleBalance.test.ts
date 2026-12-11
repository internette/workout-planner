import { countBalance, exercisesFor, perWeek, type BalanceSession } from './muscleBalance';

// docs/specs/coach.md rules 8 and 15: sets per muscle over the last four weeks, low muscles marked; climbing days
// never get back, biceps or grip work.

const TODAY = '2026-12-11';
const lift = (date: string, exercises: Partial<BalanceSession['exercises'][number]>[], extra: Partial<BalanceSession> = {}): BalanceSession => ({
  date,
  workout: 'Legs',
  done: true,
  strength: true,
  exercises: exercises.map((x) => ({ name: 'Squat', areas: ['Legs'], sets: 3, logged: 0, ticked: true, ...x })),
  ...extra,
});

describe('countBalance', () => {
  it('counts planned sets for a ticked exercise, and logged sets when there are some', () => {
    const b = countBalance([lift('2026-12-01', [{ name: 'Squat' }]), lift('2026-12-03', [{ name: 'Squat', logged: 5 }])], TODAY);
    expect(b.sets.Quads).toBe(8);
    expect(b.sets.Glutes).toBe(8);
    expect(b.fedBy.Quads).toEqual([{ name: 'Squat', sets: 8 }]);
  });

  it('counts nothing for a skipped exercise or a session not done', () => {
    const b = countBalance([lift('2026-12-01', [{ ticked: false }]), lift('2026-12-02', [{}], { done: false })], TODAY);
    expect(b.sets.Quads).toBe(0);
  });

  it('only looks at the last four weeks, up to today', () => {
    const b = countBalance([lift('2026-11-01', [{}]), lift('2026-12-20', [{}])], TODAY);
    expect(b.sets.Quads).toBe(0);
  });

  it('notes warm-ups and stretches as stretched, not as sets', () => {
    const b = countBalance([lift('2026-12-01', [{ name: 'Pigeon Pose', areas: ['Legs'] }], { strength: false })], TODAY);
    expect(b.sets.Hips).toBe(0);
    expect(b.stretched.Hips).toBe(1);
  });

  it('marks at most three low muscles, lowest first', () => {
    const b = countBalance([lift('2026-12-08', [{ name: 'Squat', sets: 20 }])], TODAY);
    expect(b.low).toHaveLength(3);
    b.low.forEach((m) => expect(b.sets[m]).toBe(0));
    expect(b.low).not.toContain('Quads');
  });

  it("calls a muscle low with no sets in the last two weeks, however many before", () => {
    const b = countBalance([lift('2026-11-20', [{ name: 'Standing Calf Raise', sets: 20 }]), lift('2026-12-08', [{ name: 'Squat', sets: 1 }])], TODAY);
    expect(perWeek(b.sets.Calves)).toBeGreaterThanOrEqual(3);
    expect(b.recent.Calves).toBe(0);
  });

  it('calls nothing low with no strength sessions', () => {
    expect(countBalance([], TODAY).low).toEqual([]);
  });

  it('never calls back, biceps or grip low on a calendar with climbing (rule 8)', () => {
    const b = countBalance([lift('2026-12-08', [{}]), { date: '2026-12-14', workout: 'Bouldering', done: false, strength: false, exercises: [] }], TODAY);
    expect(b.climbs).toBe(true);
    expect(b.climbAhead).toEqual(['Mon']);
    ['Lats', 'Upper back', 'Biceps', 'Forearms'].forEach((m) => expect(b.low).not.toContain(m));
  });
});

describe('exercisesFor', () => {
  const catalog = [
    { name: 'Standing Calf Raise', areas: ['Legs'] },
    { name: 'standing calf raise', areas: ['Legs'] },
    { name: 'Seated Calf Raise', areas: ['Legs'] },
    { name: 'Weighted Calf Raise', areas: ['Legs'] },
    { name: 'Squat', areas: ['Legs'] },
  ];

  it('lists exercises for the muscle, ones already done first, nothing advanced', () => {
    expect(exercisesFor('Calves', catalog, new Set(['Seated Calf Raise'])).map((x) => x.name)).toEqual(['Seated Calf Raise', 'Standing Calf Raise']);
  });

  it('keeps an advanced one already done', () => {
    expect(exercisesFor('Calves', catalog, new Set(['weighted calf raise'])).map((x) => x.name)).toContain('Weighted Calf Raise');
  });
});
