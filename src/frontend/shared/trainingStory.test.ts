import { STORY_MIN, answersFromStory, fromYourTraining, sessionsFrom, storyLines, storyText, trainingStory, type Session } from './trainingStory';
import { cleanAnswers } from '@moonshot/core/programDraft';

// docs/specs/coach.md, "Recommended from your training", rule 37.
const TODAY = '2026-12-11'; // a Friday
const s = (iso: string, x: Partial<Session> = {}): Session => ({
  iso,
  done: true,
  name: 'Full Body',
  kind: 'lift',
  minutes: 45,
  areas: [],
  exercises: [],
  equipment: [],
  did: [],
  top: {},
  effort: null,
  ...x,
});
/** ISO date `n` days before today. */
const ago = (n: number) => {
  const d = new Date(Date.UTC(2026, 11, 11 - n));
  return d.toISOString().slice(0, 10);
};

describe('trainingStory: Done', () => {
  it('counts done workouts, with warm-ups and same-day stretches counting with their workout', () => {
    const st = trainingStory(
      [
        s(ago(10), { kind: 'warmup' }),
        s(ago(10)),
        s(ago(10), { kind: 'stretch' }),
        s(ago(9), { kind: 'stretch' }), // a stretch day of its own counts
        s(ago(8), { done: false }),
        s(ago(-2)), // still to come
      ],
      TODAY,
    );
    expect(st.done).toBe(2);
    expect(st.since).toBe(ago(10));
  });
  it('says about how many a week over the last four weeks', () => {
    const st = trainingStory(Array.from({ length: 12 }, (_, i) => s(ago(i * 2 + 1))).concat(s(ago(60))), TODAY);
    expect(st.perWeekLately).toBe(3);
  });
  it('needs a few workouts before it is offered', () => {
    expect(STORY_MIN).toBe(3);
  });
});

describe('trainingStory: When', () => {
  it('finds the weekdays trained in at least two of every five weeks, over the last eight', () => {
    // Mondays every week for 8 weeks, Wednesdays twice, a Saturday once.
    const mondays = Array.from({ length: 8 }, (_, w) => s(ago(4 + w * 7)));
    const wednesdays = [s(ago(2)), s(ago(9))];
    const st = trainingStory([...mondays, ...wednesdays, s(ago(6))], TODAY);
    expect(st.usualDays).toEqual([1]);
    // Four weeks of Wednesdays is enough.
    const more = [s(ago(16)), s(ago(23))];
    expect(trainingStory([...mondays, ...wednesdays, ...more], TODAY).usualDays).toEqual([1, 3]);
  });
  it('gives the middle length of main workouts, rounded to 5 minutes', () => {
    const st = trainingStory([s(ago(1), { minutes: 40 }), s(ago(2), { minutes: 47 }), s(ago(3), { minutes: 90 }), s(ago(4), { kind: 'stretch', minutes: 10 })], TODAY);
    expect(st.minutes).toBe(45);
  });
  it('names the weekday missed most, only when missed at least twice', () => {
    const fridays = [s(ago(7), { done: false }), s(ago(14), { done: false })];
    expect(trainingStory([...fridays, s(ago(1))], TODAY).missedMost).toBe(5);
    expect(trainingStory([fridays[0], s(ago(1))], TODAY).missedMost).toBeNull();
    // Today isn't missed yet.
    expect(trainingStory([s(TODAY, { done: false }), fridays[0]], TODAY).missedMost).toBeNull();
  });
});

describe('trainingStory: lifts', () => {
  it('lists up to three that went up, biggest rise first', () => {
    const st = trainingStory(
      [
        s(ago(30), { top: { 'Lat Pulldown': 50, 'Goblet Squat': 25, Curl: 15, Row: 40 } }),
        s(ago(2), { top: { 'Lat Pulldown': 65, 'Goblet Squat': 35, Curl: 20, Row: 45 } }),
      ],
      TODAY,
    );
    expect(st.wentUp).toEqual([
      { name: 'Lat Pulldown', from: 50, to: 65 },
      { name: 'Goblet Squat', from: 25, to: 35 },
      { name: 'Curl', from: 15, to: 20 },
    ]);
  });
  it('finds one stuck for its last three or more sessions across at least two weeks', () => {
    const press = (n: number, w: number) => s(ago(n), { top: { 'Shoulder Press': w } });
    const st = trainingStory([press(40, 10), press(28, 15), press(21, 15), press(14, 15), press(7, 15)], TODAY);
    expect(st.stuck).toEqual([{ name: 'Shoulder Press', at: 15, weeks: 4 }]);
    // Three sessions inside a week isn't stuck.
    expect(trainingStory([press(5, 15), press(3, 15), press(1, 15)], TODAY).stuck).toEqual([]);
  });
  it("doesn't count a lift as stuck while its reps at that weight are still going up (coach spec rule 52)", () => {
    const pulldown = (n: number, w: number, r: number) => s(ago(n), { top: { 'Lat Pulldown': w }, topReps: { 'Lat Pulldown': r } });
    const climbing = [pulldown(28, 60, 12), pulldown(21, 70, 9), pulldown(14, 70, 9), pulldown(7, 70, 10)];
    expect(trainingStory(climbing, TODAY).stuck).toEqual([]);
    // Same weight and same reps for two weeks is still stuck.
    const flat = [pulldown(28, 60, 12), pulldown(21, 70, 9), pulldown(14, 70, 9), pulldown(7, 70, 9)];
    expect(trainingStory(flat, TODAY).stuck).toEqual([{ name: 'Lat Pulldown', at: 70, weeks: 3 }]);
  });
});

describe('trainingStory: skipped, least worked, effort', () => {
  it('finds exercises left undone in three or more done workouts', () => {
    const w = (n: number) => s(ago(n), { exercises: ['Squat', 'Cable Hip Abduction'], did: ['Squat'] });
    expect(trainingStory([w(1), w(3), w(5)], TODAY).skipped).toEqual([{ name: 'Cable Hip Abduction', times: 3 }]);
    expect(trainingStory([w(1), w(3)], TODAY).skipped).toEqual([]);
    // A workout marked done with nothing ticked says nothing about its exercises.
    const blank = (n: number) => s(ago(n), { exercises: ['Squat'], did: [] });
    expect(trainingStory([blank(1), blank(2), blank(3)], TODAY).skipped).toEqual([]);
  });
  it('names the areas worked least lately, when under half the average', () => {
    const lift = (n: number, areas: string[]) => s(ago(n), { areas });
    const st = trainingStory(
      [lift(1, ['Legs', 'Back', 'Core']), lift(3, ['Chest', 'Arms', 'Back']), lift(5, ['Legs', 'Core', 'Arms']), lift(8, ['Back', 'Chest', 'Legs'])],
      TODAY,
    );
    expect(st.leastWorked).toEqual(['Shoulders']);
    // Not with fewer than four lifting workouts in four weeks.
    expect(trainingStory([lift(1, ['Legs']), lift(2, ['Legs']), lift(3, ['Legs'])], TODAY).leastWorked).toEqual([]);
  });
  it('compares the last three weeks of effort with the weeks before', () => {
    const e = (n: number, effort: number) => s(ago(n), { effort });
    expect(trainingStory([e(40, 2), e(30, 2), e(10, 3), e(3, 4)], TODAY).effort).toBe('harder');
    expect(trainingStory([e(40, 4), e(30, 4), e(10, 3), e(3, 3)], TODAY).effort).toBe('easier');
    expect(trainingStory([e(40, 3), e(10, 3), e(3, 3)], TODAY).effort).toBe('steady');
    expect(trainingStory([e(10, 3), e(3, 3)], TODAY).effort).toBeNull();
  });
});

describe('storyLines and storyText', () => {
  it('writes each line, leaving out empty ones', () => {
    const st = trainingStory(
      [
        s(ago(10), { top: { 'Lat Pulldown': 50 }, equipment: ['Lat pulldown / row'] }),
        s(ago(3), { top: { 'Lat Pulldown': 65 }, kind: 'climb', name: 'Climbing' }),
        s(ago(1), { kind: 'stretch', name: 'Splits' }),
      ],
      TODAY,
    );
    const lines = storyLines(st);
    expect(lines.map((l) => l.label)).toEqual(['Done', 'When', 'What you do', 'Went up']);
    expect(lines[0].text).toBe('3 workouts since Dec 1 · about 1 a week lately');
    expect(lines[3].text).toBe('Lat Pulldown 50 → 65 lb');
    expect(storyText(st)).toContain('Equipment their exercises used: Lat pulldown / row.');
  });
});

describe('sessionsFrom', () => {
  it('reads kinds, each-side names, ticks, logged weights and effort from the loaded data', () => {
    const av = (id: string, x: Record<string, unknown>) => ({ id, exKey: id, s: 'c', name: 'W', time: '45 min', areas: ['Legs'], warmup: false, stretch: false, yoga: false, ...x });
    const [lift, run] = sessionsFrom({
      entries: [
        { m: 11, d: 1, iso: '2026-12-01', av: av('a', {}) as any },
        { m: 11, d: 2, iso: '2026-12-02', av: av('b', { ride: { run: true }, time: '1h 5 min' }) as any },
      ],
      EXV: { a: [{ name: 'Lunge · Left', equipment: ['Dumbbells'] } as any, { name: 'Lunge · Right' } as any, { name: 'Squat', equipment: [] } as any] },
      done: { a: ['Squat'] },
      rideDone: {},
      setLog: { a: { 'Lunge · Left': [{ w: 20, r: 10 }, { w: 25, r: 8 }], 'Lunge · Right': [{ w: 25, r: 8 }] } },
      DIARY: { a: { m: 11, d: 1, mood: null, rpe: 4, note: '', workout: 'W' } },
    });
    expect(lift).toMatchObject({ kind: 'lift', done: true, minutes: 45, exercises: ['Lunge', 'Squat'], equipment: ['Dumbbells'], top: { Lunge: 25 }, topReps: { Lunge: 8 }, effort: 4 });
    expect(lift.did.sort()).toEqual(['Lunge', 'Squat']);
    expect(run).toMatchObject({ kind: 'run', minutes: 65, effort: null });
  });
});

describe('answersFromStory (rule 38)', () => {
  // Lifting Mondays and Wednesdays, climbing Tuesdays, for four weeks; warm-ups before lifting, a stretch after.
  const weeks = [0, 7, 14, 21];
  const sessions = weeks.flatMap((w) => [
    s(ago(w + 4), { kind: 'warmup' }),
    s(ago(w + 4), { minutes: 50, equipment: ['Dumbbells'] }),
    s(ago(w + 4), { kind: 'stretch' }),
    s(ago(w + 2), { minutes: 40 }),
    s(ago(w + 3), { kind: 'climb', name: 'Climbing', minutes: 90 }),
  ]);
  const st = trainingStory(sessions, TODAY);

  it('fills days, length, equipment, cross training, warm-ups and stretching from the training', () => {
    const base = cleanAnswers({ days: [0, 6], minutes: 75, warmup: false, stretching: 'none', cross: [{ what: 'climbing', days: [5], hard: true, onCalendar: true }] });
    const a = answersFromStory(st, base, ['Bench']);
    expect(a.days).toEqual([1, 3]);
    expect(a.minutes).toBe(45);
    expect(a.equipment).toEqual(['Dumbbells', 'Bench'].filter((x) => a.equipment.includes(x)));
    expect(a.equipment).toContain('Dumbbells');
    expect(a.equipment).toContain('Bench');
    expect(a.cross).toEqual([{ what: 'climbing', days: [2], hard: true, onCalendar: true }]);
    expect(a.warmup).toBe(true);
    expect(a.stretching).toBe('after');
    expect(a.fromTraining).toContain('Done: ');
  });

  it('keeps the base answers where the training says nothing', () => {
    const empty = trainingStory([], TODAY);
    const base = cleanAnswers({ days: [2, 4], minutes: 30, warmup: false, stretching: 'none' });
    const a = answersFromStory(empty, base);
    expect(a.days).toEqual([2, 4]);
    expect(a.minutes).toBe(30);
    expect(a.warmup).toBe(false);
    expect(a.stretching).toBe('none');
  });
});

describe('fromYourTraining (rule 40)', () => {
  const st = trainingStory(
    [1, 3, 5].map((n) =>
      s(ago(n * 7), {
        exercises: ['Lat Pulldown', 'Squat', 'Cable Hip Abduction'],
        did: ['Lat Pulldown', 'Squat'],
        top: { 'Lat Pulldown': 50 + (5 - n) * 5 },
      }),
    ),
    TODAY,
  );
  const ex = (name: string, weight_lb: number | null, isNew = false) => ({ name, sets: 3, reps: 10, hold_seconds: null, weight_lb, rest_seconds: 60, each_side: false, new: isNew, equipment: [], areas: [] });
  it('says what starts heavier, what is new, what was left out and how many were kept', () => {
    const draft = { name: 'P', summary: '', blocks: [], workouts: [{ name: 'A', kind: 'lift' as const, warmup: false, stretch: false, yoga: false, cross: false, minutes: 45, notes: '', exercises: [ex('Lat Pulldown', 75), ex('Squat', null), ex('Landmine Press', 20, true)] }] };
    expect(fromYourTraining(draft, st)).toEqual({ heavier: [{ name: 'Lat Pulldown', to: 75 }], newOnes: ['Landmine Press'], leftOut: ['Cable Hip Abduction'], kept: 2 });
  });
});
