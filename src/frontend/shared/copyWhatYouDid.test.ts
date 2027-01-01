import { sessionOffers } from '@moonshot/core/lastNumbers';
import { copyAskVals, lastAskVals } from '@moonshot/core/lastAsk';

// Spec: Workout editor, item 24 ("Copy with what you did?").

const plan = [
  { name: 'Leg Press', sets: '3 × 8', weight: '90 lb' },
  { name: 'Leg Extension', sets: '3 × 10', weight: '40 lb' },
  { name: 'Hip Thrust', sets: '3 × 10', weight: '60 lb' },
  { name: 'Plank', sets: '3 × 45 sec', weight: '' },
  { name: 'Calf Raise', sets: '3 × 12', weight: '50 lb' },
];
const logged = {
  'Leg Press': [
    { w: 100, r: 8 },
    { w: 100, r: 8 },
    { w: 95, r: 8 },
  ],
  'Leg Extension': [
    { w: 40, r: 10 },
    { w: 40, r: 10 },
  ],
  // Done as planned: not asked about.
  'Hip Thrust': [
    { w: 60, r: 10 },
    { w: 60, r: 10 },
    { w: 60, r: 10 },
  ],
  // Timed sets keep the plan.
  Plank: [{ w: null, r: 1 }],
};

describe('what you did in a session', () => {
  it('lists only the exercises done differently, with sets done and the heaviest set', () => {
    expect(sessionOffers(plan, logged)).toEqual([
      { name: 'Leg Press', plan: '3 × 8 · 90 lb', last: '3 × 8 · 100 lb', sets: '3 × 8', weight: '100 lb' },
      { name: 'Leg Extension', plan: '3 × 10 · 40 lb', last: '2 × 10 · 40 lb', sets: '2 × 10', weight: '40 lb' },
    ]);
  });

  it('keeps the plan for exercises not logged, and asks nothing with no logged sets', () => {
    expect(sessionOffers(plan, undefined)).toEqual([]);
    expect(sessionOffers(plan, {})).toEqual([]);
    expect(sessionOffers(plan, { 'Calf Raise': [{ w: null, r: null }] })).toEqual([]);
  });

  it('matches names ignoring case and spaces, each once', () => {
    const twice = [plan[0], plan[0]];
    expect(sessionOffers(twice, { ' leg press ': logged['Leg Press'] })).toHaveLength(1);
  });

  it('only counts sets and reps for bodyweight moves', () => {
    expect(
      sessionOffers([{ name: 'Push-up', sets: '3 × 10', weight: '' }], {
        'Push-up': [
          { w: null, r: 12 },
          { w: null, r: 10 },
          { w: null, r: 11 },
        ],
      }),
    ).toEqual([{ name: 'Push-up', plan: '3 × 10', last: '3 × 12', sets: '3 × 12', weight: '' }]);
  });
});

const noop = () => undefined;
const base = { more: false, showMore: noop, use: noop, keep: noop, close: noop, busy: false };

describe('Copy with what you did?', () => {
  it('shows the plan over what you did, with its own buttons', () => {
    const v = copyAskVals(sessionOffers(plan, logged), { ...base, day: 'Mon, Dec 21' });
    expect(v.title).toBe('Copy with what you did?');
    expect(v.note).toBe('You did 2 exercises differently from the plan on Mon, Dec 21.');
    expect(v.rows[0]).toEqual({ name: 'Leg Press', plan: 'Planned 3 × 8 · 90 lb', last: 'You did 3 × 8 · 100 lb' });
    expect(v.useLabel).toBe('Use what I did');
    expect(v.keepLabel).toBe('Use the plan');
    expect(v.busyLabel).toBe('Saving…');
  });

  it('says one exercise, and lists the first three before Show N more', () => {
    const one = copyAskVals(sessionOffers(plan, logged).slice(0, 1), { ...base, day: 'Mon, Dec 21' });
    expect(one.note).toBe('You did 1 exercise differently from the plan on Mon, Dec 21.');
    const five = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ name, plan: 'x', last: 'y', sets: '3 × 8', weight: '' }));
    const v = copyAskVals(five, { ...base, day: '' });
    expect(v.rows).toHaveLength(3);
    expect(v.moreLabel).toBe('Show 2 more');
    expect(copyAskVals(five, { ...base, day: '', more: true }).rows).toHaveLength(5);
  });

  it('leaves the last-numbers question as it was', () => {
    const v = lastAskVals([], { ...base, program: false });
    expect(v.useLabel).toBe('Use my last numbers');
    expect(v.keepLabel).toBe('Keep the plan’s');
  });
});
