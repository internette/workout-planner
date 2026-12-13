import { lastAskVals } from './lastAsk';

const offer = (name: string) => ({
  name,
  plan: '3 × 10 · 90 lb',
  last: '3 × 10 · 110 lb',
  sets: '3 × 10',
  weight: '110 lb',
});
const noop = () => undefined;
const base = {
  more: false,
  showMore: noop,
  use: noop,
  keep: noop,
  close: noop,
  busy: false,
};

describe('Pick up where you left off?', () => {
  it('shows the plan over last time for each lift', () => {
    const v = lastAskVals([offer('Leg Press')], { ...base, program: false });
    expect(v.title).toBe('Pick up where you left off?');
    expect(v.rows).toEqual([
      {
        name: 'Leg Press',
        plan: 'Plan 3 × 10 · 90 lb',
        last: 'Last time 3 × 10 · 110 lb',
      },
    ]);
    expect(v.moreLabel).toBe('');
  });

  it('lists the first three, then Show N more', () => {
    const offers = ['A', 'B', 'C', 'D', 'E'].map(offer);
    const v = lastAskVals(offers, { ...base, program: true });
    expect(v.rows).toHaveLength(3);
    expect(v.moreLabel).toBe('Show 2 more');
    const all = lastAskVals(offers, { ...base, program: true, more: true });
    expect(all.rows).toHaveLength(5);
    expect(all.moreLabel).toBe('');
  });

  it('says how many lifts in a program were different', () => {
    expect(lastAskVals(['A', 'B'].map(offer), { ...base, program: true }).note).toBe(
      '2 lifts in this program were different last time. Start from what you did?',
    );
  });
});
