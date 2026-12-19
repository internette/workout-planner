jest.mock('server-only', () => ({}));
import { prepPrompt, signsPrompt, tidyPrep, tidySigns } from './readiness';

// docs/specs/coach.md, Readiness, rules 41 and 42: the coach's signs and prep keep only what the app can count and add.
const catalog = [
  { name: 'Wall Sit', areas: ['Legs'] },
  { name: 'Squat', areas: ['Legs'] },
  { name: 'Plank', areas: ['Core'] },
];
const none = { exercise: null, sets: null, reps: null, seconds: null, area: null, session_kind: null, per_week: null, weeks: null, question: null, unit: null, target: null, lower: null };

describe('tidySigns (rule 41)', () => {
  it('keeps Spellbook workout targets, known areas and kinds, and finished quick checks', () => {
    const signs = tidySigns(
      {
        signs: [
          { ...none, kind: 'workout_target', exercise: 'wall sit', sets: 3, seconds: 60 },
          { ...none, kind: 'how_often', area: 'Legs', per_week: 2, weeks: 4 },
          { ...none, kind: 'how_often', session_kind: 'run', per_week: 2, weeks: 3 },
          { ...none, kind: 'quick_check', question: 'How long can you hold a wall sit', unit: 'sec', target: 90 },
        ],
      },
      catalog,
    );
    expect(signs).toEqual([
      { kind: 'did', id: 's1', exercise: 'Wall Sit', sets: 3, seconds: 60 },
      { kind: 'often', id: 's2', label: 'Legs', noun: 'leg day', perWeek: 2, weeks: 4, areas: ['Legs'] },
      { kind: 'often', id: 's3', label: 'Runs and walks', noun: 'run', perWeek: 2, weeks: 3, kinds: ['run'] },
      { kind: 'check', id: 's4', title: 'How long can you hold a wall sit: 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 },
    ]);
  });
  it('drops exercises not in the Spellbook, unknown areas and unfinished signs, and keeps four at most', () => {
    const signs = tidySigns(
      {
        signs: [
          { ...none, kind: 'workout_target', exercise: 'Ski Jumps', sets: 3, reps: 10 },
          { ...none, kind: 'how_often', area: 'Toes', per_week: 2, weeks: 4 },
          { ...none, kind: 'quick_check', question: 'How far?', unit: 'cm', target: null },
          ...[1, 2, 3, 4, 5].map((n) => ({ ...none, kind: 'quick_check', question: 'Q' + n, unit: '', target: n })),
        ],
      },
      catalog,
    );
    expect(signs.map((s) => s.kind)).toEqual(['check', 'check', 'check', 'check']);
    expect(signs[0].id).toBe('s1');
  });
});

describe('tidyPrep (rule 42)', () => {
  it('keeps Spellbook exercises on the days they already train', () => {
    const prep = tidyPrep(
      {
        exercises: [
          { name: 'Wall Sit', sets: 3, reps: null, seconds: 45, days: ['Tue', 'Thu', 'Sat'] },
          { name: 'Lunge Jumps', sets: 3, reps: 8, seconds: null, days: ['Tue'] },
          { name: 'Squat', sets: 3, reps: 10, seconds: null, days: ['Sun'] },
        ],
      },
      catalog,
      [2, 4],
    );
    expect(prep).toEqual([{ exercise: 'Wall Sit', sets: 3, seconds: 45, days: [2, 4] }]);
  });
});

describe('the prompts', () => {
  it('give the date, the Spellbook, and what is left', () => {
    expect(signsPrompt({ name: 'Ski season', date: '2027-01-10', today: '2026-12-19', catalog, recent: '' })).toContain('- Wall Sit (Legs)');
    const text = prepPrompt({ name: 'Ski season', date: '2027-01-10', today: '2026-12-19', left: ['Legs twice a week for 4 weeks'], days: ['Tue', 'Thu'], catalog });
    expect(text).toContain('- Legs twice a week for 4 weeks');
    expect(text).toContain('Tue, Thu');
  });
});
