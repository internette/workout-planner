import { ACHIEVEMENTS, FAMILIES, ladder, tierColor } from './catalog';

// docs/specs/ranks-and-rewards.md, Achievements (rules 19 and 20): 2000 achievements in families, each a ladder of
// round-number tiers. The total must stay 2000 if families change.

describe('the achievements catalog', () => {
  it('has exactly 2000 achievements', () => {
    expect(ACHIEVEMENTS).toHaveLength(2000);
  });

  it('gives each a unique id and name', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(2000);
    expect(new Set(ACHIEVEMENTS.map((a) => a.name)).size).toBe(2000);
  });

  it('climbs every ladder in steps that only go up', () => {
    FAMILIES.forEach((f) => {
      for (let i = 1; i < f.ladder.length; i++) expect(f.ladder[i]).toBeGreaterThan(f.ladder[i - 1]);
    });
  });

  it('says how to earn each one', () => {
    ACHIEVEMENTS.forEach((a) => expect(a.how).toBeTruthy());
  });

  it('colors the tiers low to high, ending on gold', () => {
    const f = FAMILIES.find((x) => x.ladder.length >= 6)!;
    const tiers = ACHIEVEMENTS.filter((a) => a.family === f);
    expect(tierColor(tiers[0])).toBe('accent');
    expect(tierColor(tiers[tiers.length - 1])).toBe('gold');
  });
});

describe('ladder', () => {
  it('picks n round numbers from first to last', () => {
    const l = ladder(1, 1000, 10);
    expect(l).toHaveLength(10);
    expect(l[0]).toBe(1);
    expect(l[9]).toBe(1000);
  });

  it('uses every whole number on a short range', () => {
    expect(ladder(1, 5, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps to round numbers', () => {
    ladder(1, 100000, 30).filter((n) => n > 10).forEach((n) => {
      const mantissa = n / 10 ** Math.floor(Math.log10(n));
      expect([1, 1.2, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 7.5, 8, 9]).toContain(mantissa);
    });
  });
});
