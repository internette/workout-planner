import { addProblem, blankQuick, checkFromDraft, coachTrouble, quickSign, requestNote, skillStartLine, weightChoices, weightHint, type AddDraft } from './add';
import type { ReadinessFacts } from './readiness';

// docs/specs/progress.md, rule 22 (Add something to get ready for) and docs/specs/coach.md, rule 41 (Suggest signs).

const TODAY = '2026-12-19';
const facts: ReadinessFacts = { today: TODAY, workouts: [], streak: 0 };
const ctx = { today: TODAY, bests: { 'Lat Pulldown': 60, 'Seated Row': 45 }, facts };
const draft = (d: Partial<AddDraft>): AddDraft => ({ type: 'skill', skill: 'pullup', lift: '', target: '', name: '', date: '', quick: [blankQuick()], suggested: [], ...d });

describe('the next step of a skill', () => {
  it('starts on the first step the logs don’t already meet, from today', () => {
    expect(skillStartLine('pullup', facts).line).toBe('You’re on step 1 of 5: dead hang. We worked that out from your logs.');
    expect(addProblem(draft({}), ctx)).toBeNull();
    expect(checkFromDraft(draft({}), ctx)).toEqual({ type: 'skill', name: 'Pull-up', skill: 'pullup', step: 0, stepSince: TODAY, setOn: TODAY });
  });
});

describe('a heavier weight', () => {
  it('offers the lifts with a weight logged', () => {
    expect(weightChoices(ctx.bests)).toEqual(['Lat Pulldown', 'Seated Row']);
  });
  it('needs a weight above the best, and says what the sign will be', () => {
    expect(addProblem(draft({ type: 'weight', lift: 'Lat Pulldown', target: '60' }), ctx)).toBe('Pick a weight above your best, 60 lb.');
    expect(addProblem(draft({ type: 'weight', lift: '' }), ctx)).toBe('Log a lift with a weight first.');
    expect(weightHint('Lat Pulldown', '70', ctx)).toBe('Your best: 60 lb. Ready when 65 lb × 8 feels steady twice in 2 weeks.');
    expect(weightHint('Lat Pulldown', '', ctx)).toBe('Your best: 60 lb.');
    expect(checkFromDraft(draft({ type: 'weight', lift: 'Lat Pulldown', target: '70' }), ctx)).toEqual({ type: 'weight', name: 'Lat Pulldown', target: 70, weightStep: 5, reps: 8, setOn: TODAY });
  });
});

describe('a season or event, and something of my own', () => {
  const wall = { question: 'How long can you hold a wall sit', unit: 'sec', target: '90', lower: false };
  it('needs a name, a date from today on, and a finished quick check', () => {
    expect(addProblem(draft({ type: 'event', quick: [wall] }), ctx)).toBe('Name it, like Ski season.');
    expect(addProblem(draft({ type: 'event', name: 'Ski season', date: '2026-12-01', quick: [wall] }), ctx)).toBe('Pick its date, today or later.');
    expect(addProblem(draft({ type: 'event', name: 'Ski season', date: '2027-01-10', quick: [{ ...wall, target: '' }] }), ctx)).toBe('Give each quick check a question and where it’s ready.');
    expect(addProblem(draft({ type: 'event', name: 'Ski season', date: '2027-01-10' }), ctx)).toBe('Add a quick check, or ask the coach to suggest signs.');
    expect(addProblem(draft({ type: 'own', name: 'Splits' }), ctx)).toBe('Add a quick check.');
  });

  it('saves the coach’s signs, then the quick checks, numbered in order', () => {
    const coach = { kind: 'time' as const, id: 'x', weeks: 3 };
    const c = checkFromDraft(draft({ type: 'event', name: ' Ski season ', date: '2027-01-10', quick: [wall, blankQuick()], suggested: [coach] }), ctx);
    expect(c).toMatchObject({ type: 'event', name: 'Ski season', date: '2027-01-10', setOn: TODAY });
    expect(c.signs?.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(c.signs?.[1]).toMatchObject({ kind: 'check', title: 'How long can you hold a wall sit: 90 sec', question: 'How long can you hold a wall sit?' });
  });

  it('writes a lower-is-better quick check as “down to”', () => {
    expect(quickSign({ question: 'Front hip from the floor?', unit: 'in', target: '4', lower: true }, 0)).toMatchObject({ title: 'Front hip from the floor: down to 4 in', lower: true });
  });
});

describe('asking the coach', () => {
  it('says what went wrong in plain words, and how many requests are left', () => {
    expect(coachTrouble('limit')).toBe('That’s all your coach requests for today. You can add your own instead.');
    expect(coachTrouble('weird')).toBe('Couldn’t reach the coach. Check your connection and try again.');
    expect(requestNote(3)).toBe('Uses 1 coach request · 3 left today');
    expect(requestNote(null)).toBe('Uses 1 coach request');
  });
});
