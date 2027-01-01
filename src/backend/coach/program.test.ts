jest.mock('server-only', () => ({}));
import { programPrompt } from './program';
import { cleanAnswers } from '@moonshot/core/programDraft';

// docs/specs/coach.md rules 28 and 33: the coach is given the answers, the Spellbook and recent training; a change
// sends the draft so far with what to change, and asks to keep the rest.

const answers = cleanAnswers({ goals: ['mobility'], days: [1, 3], equipment: [], cross: [{ what: 'climbing', days: [2], hard: true, onCalendar: true }] });
const catalog = [{ name: 'Pigeon Pose', areas: ['Legs'], equipment: [] }];

describe('programPrompt', () => {
  it('gives the answers, the Spellbook and recent training', () => {
    const text = programPrompt({ answers, catalog, recent: '2026-12-01 Mon: Legs' });
    expect(text).toContain('Bodyweight only, no weights.');
    expect(text).toContain('- Pigeon Pose (Legs;');
    expect(text).toContain('2026-12-01 Mon: Legs');
    expect(text).toContain('named exactly: Climbing.');
    expect(text).not.toContain('What to change');
  });

  it('sends the draft and the change asked for', () => {
    const draft = { name: 'Bend', summary: '', workouts: [], blocks: [] };
    const text = programPrompt({ answers, catalog, recent: '', change: { draft, ask: 'One day fewer' } });
    expect(text).toContain('"name":"Bend"');
    expect(text).toContain('One day fewer\nChange only that');
    expect(text).toContain('Nothing logged yet.');
  });

  it('gives what their training shows only for From my training (rules 37 and 39)', () => {
    expect(programPrompt({ answers, catalog, recent: '' })).not.toContain('What their training shows');
    const from = cleanAnswers({ ...answers, fromTraining: 'Stuck: Shoulder Press at 15 lb for 5 weeks.' });
    const text = programPrompt({ answers: from, catalog, recent: '' });
    expect(text).toContain('## What their training shows');
    expect(text).toContain('Stuck: Shoulder Press at 15 lb for 5 weeks.');
    expect(text).toContain("change what's stuck or often skipped");
    expect(text).toContain('swap a free-weight exercise for a machine one, or a machine one for free weights');
  });

  it('keeps the training lines to their limit', () => {
    expect(cleanAnswers({ fromTraining: 'x'.repeat(5000) }).fromTraining.length).toBe(2000);
    expect(cleanAnswers({ fromTraining: 42 }).fromTraining).toBe('');
  });
});
