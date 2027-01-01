import { checkAssistantProgram, programSaved } from './program';

// docs/specs/assistant-plans.md rules 45 and 46: a program from the assistant, checked for its shape and saved as a draft.

const catalog = [{ name: 'Goblet Squat', areas: ['Legs'], equipment: ['Dumbbells'] }];
const sent = (x: Record<string, unknown> = {}) => ({
  name: 'Ski Season Strong',
  summary: 'Legs and balance for your ski trip.',
  workouts: [
    { name: 'Ski Legs', kind: 'lift', minutes: 45, exercises: [{ name: 'goblet squat', sets: 3, reps: 8, weight_lb: 40 }, { name: 'Skater Hops', sets: 3, reps: 10, areas: ['Legs'] }] },
    { name: 'Easy Ride', kind: 'ride', minutes: 40 },
  ],
  blocks: [{ name: 'Build', weeks: 6, by_week: true, climb_lb: 5, days: [{ day: 1, workouts: ['Ski Legs'] }, { day: 3, workouts: ['Easy Ride'] }, { day: 5, workouts: ['Ski Legs'] }] }],
  ...x,
});

describe('checkAssistantProgram', () => {
  it('keeps the program, named as sent, with Spellbook names and new exercises marked', () => {
    const r = checkAssistantProgram(sent(), catalog);
    expect('program' in r).toBe(true);
    if (!('program' in r)) return;
    expect(r.title).toBe('Ski Season Strong');
    expect(r.summary).toBe('Legs and balance for your ski trip.');
    expect(r.program.workouts[0].exercises.map((e) => [e.name, e.new, e.rest_seconds])).toEqual([
      ['Goblet Squat', false, 60],
      ['Skater Hops', true, 60],
    ]);
    expect(r.program.blocks[0]).toMatchObject({ weeks: 6, by_week: true, climb_lb: 5, climb_every: 1 });
  });

  it('has no summary when none was sent', () => {
    const r = checkAssistantProgram(sent({ summary: undefined }), catalog);
    expect('program' in r && r.summary).toBeNull();
  });

  it('sends back what to fix', () => {
    const r = checkAssistantProgram(sent({ blocks: [{ name: 'Build', weeks: 20, days: [{ day: 1, workouts: ['Ski Legs'] }] }] }), catalog);
    expect('problems' in r && r.problems).toEqual(expect.arrayContaining(['Block "Build": weeks must be 1 to 12.', 'Workout "Easy Ride" isn\'t on any day.']));
  });
});

describe('programSaved', () => {
  it('says how long it is and where to look it over', () => {
    const r = checkAssistantProgram(sent(), catalog);
    if (!('program' in r)) throw new Error('not kept');
    expect(programSaved(r.program, 'https://moonshot.example/calendar')).toBe(
      'Saved "Ski Season Strong" to Moonshot as a draft: 6 weeks, 3 days a week. It isn\'t in their programs yet. Tell them to go back to Moonshot (https://moonshot.example/calendar) to look it over, then start it or save it for later; if Moonshot is still open there, it\'s already waiting for them.',
    );
  });
});
