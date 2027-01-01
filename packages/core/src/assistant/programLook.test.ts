import type { DraftExercise, ProgramDraft } from '../programDraft';
import { keptNotice, lookOver, programLine } from './programLook';

const ex = (name: string, more: Partial<DraftExercise> = {}): DraftExercise => ({
  name,
  sets: 3,
  reps: 8,
  hold_seconds: null,
  weight_lb: null,
  rest_seconds: 90,
  each_side: false,
  new: false,
  equipment: [],
  areas: ['Legs'],
  ...more,
});
const program: ProgramDraft = {
  name: 'Ski Season Strong',
  summary: 'Legs first.',
  workouts: [
    { name: 'Legs', kind: 'lift', warmup: false, stretch: false, yoga: false, cross: false, minutes: 45, notes: '', exercises: [ex('Squat', { weight_lb: 95 }), ex('Side Plank', { reps: null, hold_seconds: 30, each_side: true, new: true })] },
    { name: 'Climbing', kind: 'lift', warmup: false, stretch: false, yoga: false, cross: true, minutes: 90, notes: '', exercises: [] },
  ],
  blocks: [
    { name: 'Build', weeks: 3, by_week: true, climb_lb: 5, climb_every: 1, days: [{ day: 1, workouts: ['Legs'] }, { day: 4, workouts: ['Legs'] }, { day: 6, workouts: ['Climbing'] }] },
    { name: 'Peak', weeks: 1, by_week: false, climb_lb: 0, climb_every: 1, days: [{ day: 2, workouts: ['Legs'] }] },
  ],
};

describe('the look-over for a program an assistant sent', () => {
  it('says its shape on the card and the page', () => {
    expect(programLine(program)).toBe('Ski Season Strong · 4 weeks, 2 days a week');
    expect(lookOver(program).shape).toBe('4 weeks · 2 days a week · about 45 min');
    expect(keptNotice(program)).toBe('“Ski Season Strong” is in your programs.');
  });

  it('lists each block with its weeks, weekdays and workouts', () => {
    const [build, peak] = lookOver(program).blocks;
    expect([build.title, build.kind, build.climb]).toEqual(['Build · weeks 1–3', 'Week by week', 'Weights go up 5 lb every week.']);
    expect([peak.title, peak.kind, peak.climb]).toEqual(['Peak · week 4', 'Same every week', '']);
    expect(build.days.map((d) => d.on)).toEqual([false, true, false, false, true, false, true]);
    expect(build.days[1].label).toBe('Monday: Legs');
    expect(build.days[0].label).toBe('Sunday: rest');
    expect(build.workouts.map((w) => w.name + w.line)).toEqual(['Legs · Mon, Thu · 45 min', 'Climbing · Sat · 90 min']);
  });

  it('shows each exercise as a workout holds it, and cross training as the person’s own', () => {
    const [legs, climbing] = lookOver(program).blocks[0].workouts;
    expect(legs.exercises).toEqual([
      { name: 'Squat', sets: '3 × 8 · 95 lb', isNew: false },
      { name: 'Side Plank (each side)', sets: '3 × 30 sec', isNew: true },
    ]);
    expect(climbing.note).toBe('Yours: it goes on the calendar on these days.');
    expect(climbing.exercises).toEqual([]);
  });
});
