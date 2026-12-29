import { keepTogether } from './keepTogether';

const NBSP = '\u00a0';

describe('keeping a set whole on an exercise line', () => {
  it('never splits a set between its weight and reps', () => {
    expect(keepTogether('did 70 × 9, 70 × 9')).toBe(`did 70${NBSP}×${NBSP}9, 70${NBSP}×${NBSP}9`);
    expect(keepTogether('3 × 9')).toBe(`3${NBSP}×${NBSP}9`);
  });

  it('keeps an amount with its unit', () => {
    expect(keepTogether('60 lb · 60 sec rest · did 8, 6 reps')).toBe(`60${NBSP}lb · 60${NBSP}sec rest · did 8, 6${NBSP}reps`);
  });

  it('still lets the line wrap between the pieces', () => {
    const out = keepTogether('3 × 9 · 60 lb · did 70 × 9, 70 × 9');
    expect(out.split(' ')).toEqual([`3${NBSP}×${NBSP}9`, '·', `60${NBSP}lb`, '·', 'did', `70${NBSP}×${NBSP}9,`, `70${NBSP}×${NBSP}9`]);
  });

  it('leaves other words alone', () => {
    expect(keepTogether('Cable Pull-Through')).toBe('Cable Pull-Through');
    expect(keepTogether('')).toBe('');
  });
});
