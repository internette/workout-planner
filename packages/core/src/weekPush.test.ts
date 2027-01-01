import { weekPushPlan, type WeekPushEntry } from './weekPush';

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
