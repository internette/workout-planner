import { addFix, cellOf, MAX_STARS, milesBetween, milesText, newTrack, starsOf, toNextStar, type Fix } from './track';

// docs/specs/moonwalk.md rules 2, 6 and 15: a star per quarter mile on foot or per mile on a bike, up to 12; a gap
// counts as a straight line capped at a believable speed; no route is kept.

const START = { lat: 40.0, lon: -105.0 };
// About 0.1 mile north, in degrees of latitude.
const TENTH = 0.1 / 69.05;
const fix = (n: number, minutes: number, acc = 5): Fix => ({ lat: START.lat + n * TENTH, lon: START.lon, acc, t: minutes * 60_000 });
const known = () => true;
const walk = (fixes: Fix[], ride = false, isKnown: (c: string) => boolean = known) => fixes.reduce((t, f) => addFix(t, f, isKnown), newTrack(ride));

describe('milesBetween', () => {
  it('measures distance on the globe', () => {
    expect(milesBetween(START, { lat: START.lat + TENTH, lon: START.lon })).toBeCloseTo(0.1, 2);
  });
});

describe('addFix', () => {
  it('adds the distance walked', () => {
    const t = walk([fix(0, 0), fix(1, 2), fix(2, 4)]);
    expect(t.miles).toBeCloseTo(0.2, 2);
    expect(t.fixes).toBe(3);
  });

  it('skips a fix too unsure to use', () => {
    const t = walk([fix(0, 0), fix(1, 2, 80)]);
    expect(t.miles).toBe(0);
    expect(t.fixes).toBe(1);
  });

  it("doesn't count GPS drift while standing still", () => {
    const t = walk([fix(0, 0, 20), { ...fix(0, 1, 20), lat: START.lat + 0.00005 }]);
    expect(t.miles).toBe(0);
  });

  it('caps a jump at the top believable speed (rule 6)', () => {
    // 1 mile in 1 minute is a car: on foot only 12 mph counts, a fifth of a mile.
    const t = walk([fix(0, 0), fix(10, 1)]);
    expect(t.miles).toBeCloseTo(0.2, 2);
    // A bike's top speed is 30 mph.
    expect(walk([fix(0, 0), fix(10, 1)], true).miles).toBeCloseTo(0.5, 2);
  });

  it('counts a locked-phone gap as a straight line', () => {
    expect(walk([fix(0, 0), fix(10, 30)]).miles).toBeCloseTo(1, 2);
  });

  it('counts new streets double toward stars', () => {
    const t = walk([fix(0, 0), fix(1, 2)], false, () => false);
    expect(t.newMiles).toBeCloseTo(0.1, 2);
    expect(t.credit).toBeCloseTo(0.2, 2);
  });
});

describe('pouch stars (rule 2)', () => {
  const credited = (credit: number, ride = false) => ({ ...newTrack(ride), credit });

  it('gives one per quarter mile on foot, one per mile on a bike', () => {
    expect(starsOf(credited(0.24))).toBe(0);
    expect(starsOf(credited(0.25))).toBe(1);
    expect(starsOf(credited(1))).toBe(4);
    expect(starsOf(credited(1, true))).toBe(1);
  });

  it('holds 12 at most', () => {
    expect(MAX_STARS).toBe(12);
    expect(starsOf(credited(10))).toBe(12);
    expect(toNextStar(credited(10))).toBeNull();
  });

  it('says how far to the next star', () => {
    expect(toNextStar(credited(0.1))).toBeCloseTo(0.15, 5);
  });
});

describe('privacy (rule 15)', () => {
  it('keeps squares as short hashes, not places', () => {
    const c = cellOf(START);
    expect(c).toMatch(/^[0-9a-z]+$/);
    expect(c).not.toContain('40');
    expect(cellOf({ lat: START.lat + 0.00001, lon: START.lon })).toBe(c);
  });

  it('keeps only the last fix, not the route', () => {
    const t = walk([fix(0, 0), fix(1, 2), fix(2, 4)]);
    expect(t.last).toEqual(fix(2, 4));
    expect(Object.values(t).some((v) => Array.isArray(v) && v.some((x) => typeof x === 'object'))).toBe(false);
  });
});

describe('milesText', () => {
  it('writes two decimals', () => {
    expect(milesText(1.4249)).toBe('1.42');
    expect(milesText(2)).toBe('2.00');
  });
});
