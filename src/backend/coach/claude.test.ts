jest.mock('server-only', () => ({}));
import { tidy, type CheckIn, type Suggestion } from './claude';
import type { CoachContext } from './gather';

// docs/specs/coach.md rule 3: at most four suggestions, of the known kinds; anything naming a workout or exercise
// that isn't really there is dropped. Rule 8: an add only uses exercises listed for a low muscle.

const ctx = {
  text: '',
  workouts: new Set(['Legs', 'Push']),
  exercises: new Set(['Squat', 'Bench Press']),
  addable: new Set(['Calf Raise']),
  ahead: new Set(['Legs']),
  sessions: { done: 4, planned: 5 },
} as CoachContext;

const noChange: Suggestion['change'] = { weight_lb: null, reps: null, sets: null, hold_seconds: null, from_date: null, to_date: null, new_exercise: null };
const s = (x: Partial<Omit<Suggestion, 'change'>> & { change?: Partial<Suggestion['change']> }): Suggestion =>
  ({ kind: 'keep', workout: null, exercise: null, text: 'Keep going.', ...x, change: { ...noChange, ...(x.change || {}) } }) as Suggestion;
const checkIn = (suggestions: Suggestion[]): CheckIn => ({ headline: 'Good week', summary: 'Nice.', suggestions });

describe('tidy: keeping only what the app can use', () => {
  it('keeps a sound suggestion as it is', () => {
    const heavier = s({ kind: 'heavier', workout: 'Legs', exercise: 'Squat', text: 'Go up to 100 lb.', change: { weight_lb: 100 } });
    expect(tidy(checkIn([heavier]), ctx).suggestions).toEqual([heavier]);
  });

  it('drops an unknown kind', () => {
    expect(tidy(checkIn([s({ kind: 'nap' as Suggestion['kind'] })]), ctx).suggestions).toEqual([]);
  });

  it('drops an exercise change naming an exercise that isn\'t in the log', () => {
    expect(tidy(checkIn([s({ kind: 'heavier', exercise: 'Leg Press', change: { weight_lb: 200 } })]), ctx).suggestions).toEqual([]);
  });

  it("clears a workout name that isn't in the log", () => {
    expect(tidy(checkIn([s({ kind: 'keep', workout: 'Pull' })]), ctx).suggestions[0].workout).toBeNull();
  });

  it('keeps at most four', () => {
    expect(tidy(checkIn(Array.from({ length: 6 }, () => s({}))), ctx).suggestions).toHaveLength(4);
  });

  it('drops a suggestion with no words', () => {
    expect(tidy(checkIn([s({ text: '   ' })]), ctx).suggestions).toEqual([]);
  });

  it('needs a workout and both dates to move a day', () => {
    const move = s({ kind: 'move_day', workout: 'Legs', change: { from_date: '2026-12-14', to_date: '2026-12-15' } });
    expect(tidy(checkIn([move]), ctx).suggestions).toHaveLength(1);
    expect(tidy(checkIn([{ ...move, change: { ...move.change, to_date: 'Tuesday' } }]), ctx).suggestions).toEqual([]);
  });

  describe('adding an exercise for a low muscle', () => {
    const add = s({ kind: 'add', workout: 'Legs', text: 'Your calves got no sets.', change: { new_exercise: 'Calf Raise', sets: 2, reps: 12 } });

    it('keeps one listed for a low muscle, into a workout in the week ahead', () => {
      expect(tidy(checkIn([add]), ctx).suggestions).toHaveLength(1);
    });

    it("drops one that isn't listed for a low muscle", () => {
      expect(tidy(checkIn([{ ...add, change: { ...add.change, new_exercise: 'Barbell Row' } }]), ctx).suggestions).toEqual([]);
    });

    it("drops one going into a workout that isn't in the week ahead", () => {
      expect(tidy(checkIn([{ ...add, workout: 'Push' }]), ctx).suggestions).toEqual([]);
    });

    it('needs reps or a hold', () => {
      expect(tidy(checkIn([{ ...add, change: { ...add.change, reps: null } }]), ctx).suggestions).toEqual([]);
    });
  });

  it('turns silly numbers into none', () => {
    const t = tidy(checkIn([s({ kind: 'heavier', exercise: 'Squat', change: { weight_lb: -5, reps: 9999 } })]), ctx).suggestions[0];
    expect(t.change.weight_lb).toBeNull();
    expect(t.change.reps).toBeNull();
  });

  it('clips the headline and summary', () => {
    const t = tidy({ headline: 'x'.repeat(200), summary: 'y'.repeat(2000), suggestions: [] }, ctx);
    expect(t.headline).toHaveLength(80);
    expect(t.summary).toHaveLength(800);
  });

  it('keeps a lighter week suggestion, with no workout or exercise (rules 3 and 19)', () => {
    const t = tidy(checkIn([s({ kind: 'lighter_week', workout: 'Legs', exercise: 'Squat', text: 'Effort went 3.1, 3.6, 4.0, 4.4.', change: { from_date: '2026-12-14' } })]), ctx).suggestions;
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ kind: 'lighter_week', workout: null, exercise: null, change: { from_date: '2026-12-14' } });
  });
});
