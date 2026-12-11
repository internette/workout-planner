import { STORY_MIN, sessionsFrom, storyLines, storyText, trainingStory, type Session } from './trainingStory';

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
    expect(lift).toMatchObject({ kind: 'lift', done: true, minutes: 45, exercises: ['Lunge', 'Squat'], equipment: ['Dumbbells'], top: { Lunge: 25 }, effort: 4 });
    expect(lift.did.sort()).toEqual(['Lunge', 'Squat']);
    expect(run).toMatchObject({ kind: 'run', minutes: 65, effort: null });
  });
});
