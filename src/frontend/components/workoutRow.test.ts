import { kindOf, kindWords, typeLabelOf } from './KindTag';
import { dayStatusWord, dropDone, entryEyebrow, withAreas } from './workoutRow';

// docs/specs/spellbook.md rule 1a (one workout row), calendar.md rule 4, chronicle.md rule 10.
describe('one workout row', () => {
  it('calls a stretch Stretching in every label', () => {
    expect(kindWords(kindOf({ stretch: true }))).toBe('Stretching');
    expect(kindWords(kindOf({ warmup: true, stretch: true }))).toBe('Warm-up · Stretching');
    expect(typeLabelOf({ stretch: true })).toBe('Stretching');
    expect(kindWords(kindOf({}))).toBe('');
  });

  it('says how a folded Day workout stands, in words', () => {
    expect(dayStatusWord('done')).toBe('Done');
    expect(dayStatusWord('partly')).toBe('Under way');
    expect(dayStatusWord('partly', true)).toBe('Partly done');
    expect(dayStatusWord('missed')).toBe('Not done');
    expect(dayStatusWord('planned')).toBe('');
  });

  it('gives a Spellbook workout one line with up to three areas', () => {
    expect(withAreas('4 exercises · ~50 min', ['Chest', 'Shoulders', 'Arms', 'Core'])).toBe('4 exercises · ~50 min · Chest, Shoulders, Arms');
    expect(withAreas('Ride · 20 mi', [])).toBe('Ride · 20 mi');
  });

  it('labels a Chronicle entry with its kind and day, or just the day', () => {
    expect(entryEyebrow('Stretching', 'Tue, Dec 15')).toBe('Stretching · Tue, Dec 15');
    expect(entryEyebrow('', 'Fri, Dec 18')).toBe('Fri, Dec 18');
  });

  it('does not say Completed in the line when Done is on its right', () => {
    expect(dropDone('Completed · 3 exercises')).toBe('3 exercises');
    expect(dropDone('6 exercises · ~50 min')).toBe('6 exercises · ~50 min');
  });
});
