// Goals as they worked before readiness (docs/specs/progress.md, Your goals, before readiness): kept until each goal
// is turned into a readiness check.
import { checkInsDue, checkInWords, goalTitle, goalView, MAX_GOALS, nowLine, ownProblem, reachedIn, targetProblem, weekendOf, type Goal, type GoalFacts } from './goals';

const facts: GoalFacts = { lifts: { 'Lat Pulldown': 60 }, holds: { 'Dead Hang': 45 }, weekDone: 3, streak: 12 };
const goal = (g: Partial<Goal>): Goal => ({ id: 'g', kind: 'lift', exercise: 'Lat Pulldown', target: 70, ...g });

describe('goal titles and lines (rule 19)', () => {
  it('says a lift goal and how close your best is', () => {
    const v = goalView(goal({}), facts);
    expect(v.title).toBe('Lat Pulldown 70 lb');
    expect(v.line).toBe('60 of 70 lb');
    expect(v.pct).toBe(86);
    expect(v.reached).toBe(false);
  });
  it('says a hold goal against your longest hold', () => {
    const v = goalView(goal({ kind: 'hold', exercise: 'Dead Hang', target: 60 }), facts);
    expect(v.title).toBe('Dead Hang 60 sec');
    expect(v.line).toBe('45 of 60 sec');
  });
  it('says sessions a week against this week', () => {
    const v = goalView(goal({ kind: 'sessions', exercise: undefined, target: 4 }), facts);
    expect(v.title).toBe('4 sessions a week');
    expect(v.line).toBe('3 of 4 this week');
  });
  it('says a streak goal against the streak', () => {
    const v = goalView(goal({ kind: 'streak', exercise: undefined, target: 30 }), facts);
    expect(v.title).toBe('30 day streak');
    expect(v.line).toBe('12 of 30 days');
  });
  it('adds the date when one is set', () => {
    expect(goalView(goal({ by: '2027-01-31' }), facts).by).toBe('By Jan 31');
    expect(goalView(goal({}), facts).by).toBe('');
  });
});

describe('reaching a goal (rule 20)', () => {
  it('is reached once you get there, and asks to save the day', () => {
    const v = goalView(goal({ target: 60 }), facts);
    expect(v.reached).toBe(true);
    expect(v.newlyReached).toBe(true);
    expect(v.pct).toBe(100);
  });
  it('says the day it was reached, and stays reached', () => {
    const v = goalView(goal({ target: 80, reachedOn: '2026-12-09' }), facts);
    expect(v.line).toBe('Reached Dec 9');
    expect(v.reached).toBe(true);
    expect(v.newlyReached).toBe(false);
  });
  it('never reaches sessions a week for good', () => {
    const v = goalView(goal({ kind: 'sessions', exercise: undefined, target: 3 }), { ...facts, weekDone: 5 });
    expect(v.reached).toBe(false);
    expect(v.line).toBe('3 of 3 this week');
    expect(v.pct).toBe(100);
  });
});

describe('adding a goal (rule 21)', () => {
  it('needs a target above where you are now', () => {
    expect(targetProblem('hold', 45, 45)).toBe('Pick a target above 45 sec.');
    expect(targetProblem('lift', 65, 60)).toBeNull();
  });
  it('takes 1 to 7 sessions a week', () => {
    expect(targetProblem('sessions', 0, 3)).not.toBeNull();
    expect(targetProblem('sessions', 8, 3)).toBe('Pick 1 to 7 sessions a week.');
    expect(targetProblem('sessions', 2, 3)).toBeNull();
  });
  it('says where you are now', () => {
    expect(nowLine('hold', 45)).toBe('Your best now is 45 sec');
  });
  it('allows up to six goals', () => {
    expect(MAX_GOALS).toBe(6);
  });
  it('names a goal for one session a week in the singular', () => {
    expect(goalTitle({ kind: 'sessions', target: 1 })).toBe('1 session a week');
  });
});

describe('the week in review (rule 24)', () => {
  it('lists the goals reached that week', () => {
    const goals = [goal({ id: 'a', reachedOn: '2026-12-09' }), goal({ id: 'b', kind: 'streak', target: 10, reachedOn: '2026-12-01' })];
    expect(reachedIn(goals, '2026-12-06', '2026-12-12')).toEqual(['Lat Pulldown 70 lb']);
  });
});

const splits = (g: Partial<Goal> = {}): Goal => ({
  id: 's', kind: 'own', name: 'Front splits', measure: 'number', unit: 'cm', start: 30, target: 0, setOn: '2026-11-02', ...g,
});
const stepsGoal = (g: Partial<Goal> = {}): Goal => ({
  id: 't', kind: 'own', name: 'Front splits', measure: 'steps', steps: ['Hands to floor', 'Hips square', 'Full split'], target: 3, setOn: '2026-11-02', ...g,
});

describe('own goals (rules 19–21)', () => {
  it('says how far a number has to go, lower being better, and where it started', () => {
    const v = goalView(splits({ checks: [{ on: '2026-12-05', value: 10 }] }), facts);
    expect(v.title).toBe('Front splits');
    expect(v.line).toBe('10 cm to go');
    expect(v.sub).toBe('Started at 30 cm on Nov 2');
    expect(v.pct).toBe(67);
  });
  it('works the other way when higher is better', () => {
    const v = goalView(splits({ name: 'Pull-ups', unit: '', start: 0, target: 5, checks: [{ on: '2026-12-05', value: 2 }] }), facts);
    expect(v.line).toBe('3 to go');
    expect(v.pct).toBe(40);
  });
  it('is reached at its Done at', () => {
    const v = goalView(splits({ checks: [{ on: '2026-12-12', value: 0 }] }), facts);
    expect(v.reached).toBe(true);
    expect(v.newlyReached).toBe(true);
  });
  it('counts steps and names the next', () => {
    const v = goalView(stepsGoal({ checks: [{ on: '2026-12-05', value: 1 }] }), facts);
    expect(v.line).toBe('1 of 3 steps');
    expect(v.sub).toBe('Next: Hips square');
    expect(v.reached).toBe(false);
    expect(goalView(stepsGoal({ checks: [{ on: '2026-12-05', value: 3 }] }), facts).reached).toBe(true);
  });
  it('needs a name, two to five steps, and a Done at that differs from now', () => {
    expect(ownProblem({ name: ' ', measure: 'number', start: 30, target: 0 })).toBe('Give your goal a name.');
    expect(ownProblem({ name: 'Splits', measure: 'steps', steps: ['One'] })).toBe('Add at least two steps.');
    expect(ownProblem({ name: 'Splits', measure: 'number', start: 30, target: 30 })).toBe('Done at has to differ from where you are now.');
    expect(ownProblem({ name: 'Splits', measure: 'number', start: 30, target: 0 })).toBeNull();
  });
});

describe('the weekend check-in (rule 24)', () => {
  it('asks only on Saturday and Sunday', () => {
    expect(weekendOf('2026-12-12')).toBe('2026-12-12');
    expect(weekendOf('2026-12-13')).toBe('2026-12-12');
    expect(weekendOf('2026-12-11')).toBeNull();
    expect(checkInsDue([splits()], '2026-12-11')).toEqual([]);
  });
  it('asks once a weekend, saved or skipped', () => {
    expect(checkInsDue([splits()], '2026-12-12')).toHaveLength(1);
    expect(checkInsDue([splits({ askedFor: '2026-12-12' })], '2026-12-13')).toEqual([]);
    expect(checkInsDue([splits({ askedFor: '2026-12-05' })], '2026-12-12')).toHaveLength(1);
  });
  it('skips goals set that weekend, reached goals and the app-tracked kinds', () => {
    expect(checkInsDue([splits({ setOn: '2026-12-12' })], '2026-12-13')).toEqual([]);
    expect(checkInsDue([splits({ reachedOn: '2026-12-01' })], '2026-12-12')).toEqual([]);
    expect(checkInsDue([goal({})], '2026-12-12')).toEqual([]);
  });
  it('says the question and the last answer, or where it started', () => {
    expect(checkInWords(splits({ checks: [{ on: '2026-11-29', value: 15 }] }))).toEqual({
      question: 'Front splits: how close are you?',
      last: 'Last time: 15 cm (Nov 29)',
    });
    expect(checkInWords(splits()).last).toBe('Started at 30 cm (Nov 2)');
    expect(checkInWords(stepsGoal({ checks: [{ on: '2026-11-29', value: 1 }] })).last).toBe('Last time: Hands to floor (Nov 29)');
    expect(checkInWords(stepsGoal()).last).toBe('No steps done yet');
  });
});
