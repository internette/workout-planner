import { weekPushNotice, weekPushPlan, weekPushSheet, type WeekPushEntry } from './weekPush';

// docs/specs/calendar.md, Week view, Push this week back (rules 16a–16e). The week is Sunday Dec 20 – Saturday Dec 26, 2026.
const week = '2026-12-20';
const e = (id: string, iso: string, more: Partial<WeekPushEntry> = {}): WeekPushEntry => ({ id, iso, name: id, done: false, ...more });

describe('pushing a week back from the Week view', () => {
  it('moves every workout still to do to the same weekday a week later (rule 16b)', () => {
    const plan = weekPushPlan([e('walk', '2026-12-26'), e('swim', '2026-12-22')], week, 1);
    expect(plan.moves).toEqual([
      { id: 'swim', name: 'swim', from: '2026-12-22', to: '2026-12-29' },
      { id: 'walk', name: 'walk', from: '2026-12-26', to: '2027-01-02' },
    ]);
    expect(plan.oneOffs).toEqual(['swim', 'walk']);
  });

  it('leaves done workouts, and workouts outside the week, where they are (rules 16b and 16c)', () => {
    const plan = weekPushPlan([e('done', '2026-12-21', { done: true }), e('before', '2026-12-19'), e('after', '2026-12-27')], week, 1);
    expect(plan.moves).toEqual([]);
  });

  it('moves a workout missed earlier in the week too (rule 16b)', () => {
    expect(weekPushPlan([e('missed', '2026-12-21')], week, 1).moves[0]).toMatchObject({ to: '2026-12-28' });
  });

  it('pushes a program from its first workout still to do this week, so its later weeks move too (rule 16c)', () => {
    const plan = weekPushPlan(
      [e('legs', '2026-12-21', { runId: 'r', done: true }), e('push', '2026-12-23', { runId: 'r' }), e('pull', '2026-12-25', { runId: 'r' })],
      week,
      1,
    );
    expect(plan.runs).toEqual([{ runId: 'r', from: '2026-12-23' }]);
    expect(plan.moves.map((m) => [m.id, m.to])).toEqual([
      ['push', '2026-12-30'],
      ['pull', '2027-01-01'],
    ]);
    // The run moves its own sessions, not the one-off list.
    expect(plan.oneOffs).toEqual([]);
  });

  it('skips this week of a weekly repeat instead of doubling up next week (rule 16d)', () => {
    const plan = weekPushPlan([e('stretch', '2026-12-24', { repeat: true })], week, 1);
    expect(plan.skips).toEqual([{ id: 'stretch', name: 'stretch', iso: '2026-12-24' }]);
    expect(plan.moves).toEqual([]);
  });

  it('moves as many weeks as picked (rule 16a)', () => {
    expect(weekPushPlan([e('walk', '2026-12-26')], week, 3).moves[0].to).toBe('2027-01-16');
  });
});

describe('the sheet and its notice (rule 16e)', () => {
  const plan = weekPushPlan(
    [e('Pull day', '2026-12-24', { runId: 'r1' }), e('Walk', '2026-12-22'), e('Yoga', '2026-12-23', { repeat: true }), e('Done one', '2026-12-21', { done: true })],
    week,
    1,
  );

  it('says what moves where, how many, when each program ends, and which repeats are skipped', () => {
    const w = weekPushSheet(plan, 1, [{ name: 'Build', end: '2027-01-30' }]);
    expect(w.saveLabel).toBe('Push back a week');
    expect(w.moves).toEqual([
      { key: 'Walk', name: 'Walk', from: 'Tue, Dec 22', to: 'Tue, Dec 29' },
      { key: 'Pull day', name: 'Pull day', from: 'Thu, Dec 24', to: 'Thu, Dec 31' },
    ]);
    expect(w.summary).toBe('2 workouts move a week later.');
    expect(w.programs).toEqual(['“Build” moves its later weeks too, so it ends Sat, Feb 6 instead of Jan 30.']);
    expect(w.skips).toBe('Yoga on Wed, Dec 23 repeats every week, so this week’s is skipped.');
    expect(w.canSave).toBe(true);
    expect(weekPushSheet(plan, 2, []).saveLabel).toBe('Push back 2 weeks');
  });

  it('says nothing moves when nothing is left', () => {
    const w = weekPushSheet(weekPushPlan([e('Done one', '2026-12-21', { done: true })], week, 1), 1, []);
    expect(w.summary).toBe('Nothing to move this week.');
    expect(w.canSave).toBe(false);
  });

  it('names the next workout once it is pushed', () => {
    expect(weekPushNotice(plan, 1, { count: 2, skipped: [], first: '2026-12-29' })).toBe('This week is a week later now. Next up: Walk on Tue, Dec 29.');
    expect(weekPushNotice(plan, 1, { count: 0, skipped: [], first: null })).toBe('Nothing this week is left to push, so nothing moved.');
  });
});
