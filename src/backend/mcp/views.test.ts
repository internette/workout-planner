jest.mock('server-only', () => ({}));
// The app's data layer saves the fixes loading finds through Supabase; the connector never saves them, so nothing here
// reaches it.
jest.mock('../../frontend/data/supabase', () => ({ supabase: {} }));
import type { PlanRows } from '@/frontend/data/planner/read';
import { picture } from './picture';
import { rangeOf } from './readTools';
import { calendarView, checkInView, chronicleView, historyView, programsView, progressView, workoutView } from './views';

// docs/specs/assistant-plans.md, "What the assistant can read" (rules 10–21). Each test hands the connector rows, as it
// reads them for one person, and checks what the assistant is told. The answers are worked out by the app's own code,
// so they're checked against what the specs say the app shows (Calendar, Progress, Programs, Chronicle, Spellbook).

// Thursday, 31 December 2026. The week is Sunday 27 December to Saturday 2 January.
const TODAY = '2026-12-31';

const ex = (id: string, workout_id: string, name: string, weight = 40) => ({
  id, workout_id, name, sets: 3, reps: 8, weight_value: weight, weight_unit: 'lb', rest_seconds: 60, icon: 'h', target_areas: ['Legs'],
});
const sets = (...pairs: [number, number][]) => pairs.map(([w, r]) => ({ w, r }));

function rows(): PlanRows {
  return {
    workouts: [
      { id: 'wL', name: 'Leg Day', kind: 'lift', notes: 'Slow on the way down.' },
      { id: 'wC', name: 'Core', kind: 'lift' },
      { id: 'wU', name: 'Upper A', kind: 'lift', program_block_id: 'b1', program_days: [1] },
    ],
    exercises: [ex('e1', 'wL', 'Squat'), ex('e2', 'wL', 'Lunge', 20), ex('e3', 'wC', 'Plank'), ex('e4', 'wC', 'Dead Bug'), ex('e5', 'wU', 'Bench Press', 45)],
    plan: [
      { id: 'p20', workout_id: 'wL', scheduled_date: '2026-12-20', status: 'completed', done_exercises: ['Squat', 'Lunge'], set_log: { Squat: sets([40, 8], [40, 8], [40, 8]) } },
      { id: 'p27', workout_id: 'wL', scheduled_date: '2026-12-27', status: 'completed', done_exercises: ['Squat', 'Lunge'], set_log: { Squat: sets([45, 8], [45, 8], [45, 8]) } },
      { id: 'p28', workout_id: 'wU', scheduled_date: '2026-12-28', status: 'completed', done_exercises: ['Bench Press'], program_run_id: 'r1', set_log: {} },
      { id: 'p29', workout_id: 'wL', scheduled_date: '2026-12-29', status: 'planned', done_exercises: [], set_log: {} },
      { id: 'p30', workout_id: 'wL', scheduled_date: '2026-12-30', status: 'completed', done_exercises: ['Squat', 'Lunge'], set_log: { Squat: sets([50, 8], [50, 8], [45, 8]) } },
      { id: 'p31a', workout_id: 'wL', scheduled_date: TODAY, status: 'planned', done_exercises: [], set_log: {} },
      { id: 'p31b', workout_id: 'wC', scheduled_date: TODAY, status: 'planned', done_exercises: ['Plank'], set_log: {} },
    ],
    diary: [{ id: 'd1', plan_entry_id: 'p27', mood: 'happy', rpe: 4, notes: 'Felt strong.' }],
    library: [],
    builtins: [{ id: 'bx1', name: 'Push-up', sets: 3, reps: 10, target_areas: ['Chest'], hold_seconds: null, sort_order: 1 }],
    builtinWorkoutRows: [{ id: 'bw1', name: 'Morning Stretch', exercises: ['Push-up'], is_stretch: true, minutes: 10 }],
    repeatDaysProbe: { error: false },
    weeksProbe: { error: false },
    programRows: [{ id: 'pg1', name: 'Base Builder' }],
    blockRows: [{ id: 'b1', program_id: 'pg1', name: '', weeks: 4, position: 0, by_week: false }],
    runRows: [{ id: 'r1', program_id: 'pg1', program_name: 'Base Builder', start_date: '2026-12-21', start_block: 0 }],
    builtinProgramRows: [],
    profileRows: [],
    foundRows: [],
    charmRows: [],
    pushRows: [],
  } as unknown as PlanRows;
}

const pic = picture(rows(), TODAY, []);

describe('the calendar (rule 14)', () => {
  const cal = calendarView(pic, '2026-12-27', '2027-01-02');
  const day = (iso: string) => cal.days.find((d) => d.date === iso)!;

  it('lists only days with something planned, in order, with their weekday', () => {
    expect(cal.days.map((d) => d.date)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', TODAY]);
    expect(day(TODAY).weekday).toBe('Thursday');
  });

  it("gives each workout its status in the app's words", () => {
    expect(day('2026-12-27').workouts![0].status).toBe('Done');
    expect(day('2026-12-29').workouts![0].status).toBe('Missed');
    expect(day(TODAY).workouts!.map((w: any) => [w.name, w.status])).toEqual([
      ['Leg Day', 'Planned'],
      ['Core', 'In progress'],
    ]);
  });

  it('marks the day the week’s streak shield covered (progress spec, rule 4)', () => {
    expect(day('2026-12-29').shield_used).toBe(true);
    expect(day('2026-12-27').shield_used).toBeUndefined();
  });

  it('gives each exercise its plan, whether it was ticked, and the sets as logged', () => {
    const squat = day('2026-12-30').workouts![0].exercises.find((e: any) => e.name === 'Squat');
    expect(squat).toEqual({ name: 'Squat', plan: '3 × 8 · 40 lb · 60 sec rest', done: true, logged: '50 × 8, 50 × 8, 45 × 8' });
    const deadBug = day(TODAY).workouts![1].exercises.find((e: any) => e.name === 'Dead Bug');
    expect(deadBug.done).toBe(false);
    expect(deadBug.logged).toBeUndefined();
  });

  it('says where a program’s session falls in it', () => {
    expect(day('2026-12-28').workouts![0].program).toBe('Base Builder · Week 2 of 4');
  });
});

describe('a workout (rule 15)', () => {
  it('finds their own workout by name, whatever the case, with each exercise’s plan', () => {
    const w: any = workoutView(pic, 'leg day');
    expect(w.found).toBe(true);
    expect(w.builtin).toBe(false);
    expect(w.notes).toBe('Slow on the way down.');
    expect(w.exercises.map((e: any) => [e.name, e.plan])).toEqual([
      ['Squat', '3 × 8 · 40 lb · 60 sec rest'],
      ['Lunge', '3 × 8 · 20 lb · 60 sec rest'],
    ]);
  });

  it('falls back to a built-in workout', () => {
    const w: any = workoutView(pic, 'Morning Stretch');
    expect(w).toMatchObject({ found: true, builtin: true, kind: 'stretch' });
    expect(w.exercises.map((e: any) => e.name)).toEqual(['Push-up']);
  });

  it('says when there is no such workout, with close names', () => {
    expect(workoutView(pic, 'Leg')).toEqual({ found: false, name: 'Leg', did_you_mean: ['Leg Day'] });
  });

  it('leaves a program’s own workouts out of the Spellbook', () => {
    expect(workoutView(pic, 'Upper A').found).toBe(false);
  });
});

describe('an exercise’s history (rule 16, spellbook spec rule 8)', () => {
  const h: any = historyView(pic, 'squat');

  it('lists every session it was logged in, newest first, with its sets and heaviest', () => {
    expect(h.sessions).toEqual([
      { date: '2026-12-30', sets: '50 × 8, 50 × 8, 45 × 8', heaviest_lb: 50 },
      { date: '2026-12-27', sets: '45 × 8, 45 × 8, 45 × 8', heaviest_lb: 45 },
      { date: '2026-12-20', sets: '40 × 8, 40 × 8, 40 × 8', heaviest_lb: 40 },
    ]);
  });

  it('gives the best ever and Last time (live workout spec, rule 12)', () => {
    expect(h.best_lb).toBe(50);
    expect(h.best_on).toBe('2026-12-30');
    expect(h.last_time).toEqual(['Last time, Dec 30: 50 × 8, 50 × 8, 45 × 8']);
  });

  it('says when nothing was logged', () => {
    expect(historyView(pic, 'Lunge')).toMatchObject({ sessions: [], note: 'Nothing logged for this exercise yet.' });
  });
});

describe('programs (rule 17)', () => {
  const p: any = programsView(pic);

  it('lists their programs with blocks and weekdays', () => {
    expect(p.your_programs).toEqual([
      { name: 'Base Builder', weeks: 4, blocks: [{ name: '', weeks: 4, week_by_week: false, workouts: [{ name: 'Upper A', days: ['Monday'] }] }] },
    ]);
  });

  it('says where a running program is, and sessions done of those planned', () => {
    expect(p.runs).toEqual([
      { program: 'Base Builder', status: 'running', start: '2026-12-21', end: '2027-01-17', now: 'Week 2 of 4', sessions_done: 1, sessions_planned: 1 },
    ]);
  });
});

describe('the Chronicle (rule 18)', () => {
  it('gives each entry’s day, workout, mood, effort and notes', () => {
    expect(chronicleView(pic, '2026-12-01', TODAY).entries).toEqual([
      { date: '2026-12-27', workout: 'Leg Day', mood: 'Happy', effort: 'Hard', notes: 'Felt strong.' },
    ]);
  });

  it('keeps to the days asked for', () => {
    expect(chronicleView(pic, '2026-12-28', TODAY).entries).toEqual([]);
  });
});

describe('progress (rule 19)', () => {
  const v: any = progressView(pic);

  it('counts the streak as the app does: a shielded miss neither adds nor breaks it (progress spec, rules 1–5)', () => {
    // Done on the 20th, 27th, 28th and 30th; the 29th was missed and shielded; today is still to do.
    expect(v.streak).toEqual({
      days: 4,
      note: 'Today’s quest is waiting. Finish it to reach 5.',
      shield: 'Shield used on Tuesday',
      longest_days: 4,
    });
  });

  it('sums up this week: done, not done and to go (progress spec, rule 35)', () => {
    expect(v.this_week).toEqual({ done: 3, not_done: 1, to_go: 2 });
  });

  it('charts the last 8 weeks, this one last', () => {
    expect(v.sessions_per_week).toHaveLength(8);
    expect(v.sessions_per_week[7]).toEqual({ week_of: '2026-12-27', planned: 6, done: 3, this_week: true });
  });

  it('gives personal bests, heaviest first', () => {
    expect(v.personal_bests[0]).toEqual({ name: 'Squat', best: '50 lb' });
  });

  it('gives XP as the ranks spec counts it: 10 an exercise ticked, 50 a finished workout', () => {
    // Four finished workouts (50 each) and 8 exercises ticked (10 each): 2 + 2 + 1 + 2, and the Plank today.
    expect(v.rank.xp).toBe(4 * 50 + 8 * 10);
    expect(v.rank.name).toBe('First spark');
  });

  it('lists readiness checks once they can be read', () => {
    expect(v.readiness).toEqual([]);
    expect(progressView(picture(rows(), TODAY, null)).readiness).toBe('Not available yet.');
  });
});

describe('the coach’s check-in (rule 20)', () => {
  it('says when the coach is off', () => {
    expect(checkInView(null, false).coach).toBe('off');
  });

  it('gives the suggestions of this week’s check-in', () => {
    const row = { created_at: '2026-12-28T10:00:00Z', result: { headline: 'A strong week', summary: 'Keep going.', suggestions: [{ kind: 'heavier', exercise: 'Squat', workout: 'Leg Day', text: 'Try 55 lb.' }] } };
    expect(checkInView(row, true)).toMatchObject({ headline: 'A strong week', suggestions: [{ kind: 'heavier', workout: 'Leg Day', exercise: 'Squat', text: 'Try 55 lb.' }] });
  });

  it('says when there is no check-in yet', () => {
    expect(checkInView(null, true)).toMatchObject({ coach: 'on', check_in: null });
  });
});

describe('ranges of days (rule 14)', () => {
  const week: [string, string] = ['2026-12-27', '2027-01-02'];
  it('uses the default range when none is given', () => expect(rangeOf({}, week)).toEqual(week));
  it('gives a week from the first day when only that is given', () => expect(rangeOf({ from: '2027-01-04' }, week)).toEqual(['2027-01-04', '2027-01-10']));
  it('refuses a range over 92 days', () => expect(rangeOf({ from: '2026-01-01', to: '2026-12-31' }, week)).toMatch(/at most 92 days/));
  it('refuses an end before the start', () => expect(rangeOf({ from: '2026-12-31', to: '2026-12-01' }, week)).toBe('to is before from.'));
  it('refuses a date that isn’t one', () => expect(rangeOf({ from: 'tomorrow' }, week)).toBe('from must be a date, YYYY-MM-DD.'));
});
