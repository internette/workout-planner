import { CHARMS, charmByKey } from '@moonshot/core/moonwalk/charms';
import { FIND_COUNT, FINDS, PER_SET, SETS } from '@moonshot/core/moonwalk/catalog';
import { coveredDays, dayNumOfIso, isoOfDayNum, usesByDay } from '@moonshot/core/moonwalk/effects';
import type { CharmRow, Model } from '@moonshot/core/types';

// docs/specs/moonwalk.md rules 7, 11–14.

describe('Finds (rule 7)', () => {
  it('has 324 Finds in 12 sets of 27', () => {
    expect(FIND_COUNT).toBe(324);
    expect(SETS).toHaveLength(12);
    expect(PER_SET).toBe(27);
  });

  it('has 16 Common, 6 Bright, 4 Rare and 1 Lunar in each set, in that order', () => {
    for (let s = 0; s < 12; s++) {
      const set = FINDS.filter((f) => f.set === s).map((f) => f.rarity);
      expect(set).toEqual([...Array(16).fill('common'), ...Array(6).fill('bright'), ...Array(4).fill('rare'), 'lunar']);
    }
  });

  it('numbers Finds by id', () => {
    FINDS.forEach((f, i) => expect(f.id).toBe(i));
  });

  it('has Wayfarer, which always fits', () => {
    const wayfarer = SETS.find((s) => /wayfarer/i.test(s.key + s.name));
    expect(wayfarer).toBeDefined();
    expect(wayfarer!.fits({ hour: 3, month: 6, miles: 0, ride: false, newShare: 0, bossFight: false })).toBe(true);
  });
});

describe('charms (rules 11–13)', () => {
  it('has 20 charms', () => {
    expect(CHARMS).toHaveLength(20);
    expect(new Set(CHARMS.map((c) => c.key)).size).toBe(20);
  });

  it('sorts them into the three tiers as the spec lists them', () => {
    const tier = (t: string) => CHARMS.filter((c) => c.tier === t).map((c) => c.name).sort();
    expect(tier('everyday')).toEqual(['Alchemist Ring', 'Comet Spark', 'Lucky Pebble', 'Lure Lantern', 'Moon Shift', 'Seed Star', 'Wide Net']);
    expect(tier('hidden')).toEqual(['Dusk Veil', 'Echo Bell', 'Iron Edge', 'Mirror Shard', 'Star Compass', 'Streak Ward', 'Twin Moon']);
    expect(tier('legendary')).toEqual(['Bookmark Ribbon', 'Hourglass', 'Second Wind', 'Sun Draught', 'Trophy Banner', 'Wish Star']);
  });

  it('finds a charm by key', () => {
    expect(charmByKey('streak-ward')?.name).toBe('Streak Ward');
    expect(charmByKey('nope')).toBeUndefined();
  });
});

describe('days a charm covers for the streak (rule 14)', () => {
  const row = (charm: string, usedDay: string, usedFor: string | null = null): CharmRow => ({ id: charm, kind: 'charm', charm, at: '', used: true, usedDay, usedEntry: null, usedFor });
  const uses = (...rows: CharmRow[]) => usesByDay({ charms: rows } as Model);

  it('round-trips day numbers', () => {
    expect(isoOfDayNum(dayNumOfIso('2026-12-11'))).toBe('2026-12-11');
  });

  it('covers the day a Streak Ward or Second Wind was used for', () => {
    const c = coveredDays(uses(row('streak-ward', '2026-12-09', '2026-12-08'), row('second-wind', '2026-12-11', '2026-12-10')), () => false);
    expect([...c].map(isoOfDayNum).sort()).toEqual(['2026-12-08', '2026-12-10']);
  });

  it('covers a Moon Shift day only once a workout is finished on the day it was used', () => {
    const u = uses(row('moon-shift', '2026-12-11', '2026-12-08'));
    expect(coveredDays(u, () => false).size).toBe(0);
    expect([...coveredDays(u, () => true)].map(isoOfDayNum)).toEqual(['2026-12-08']);
  });

  it('covers the 7 days a Bookmark Ribbon starts', () => {
    const c = coveredDays(uses(row('bookmark-ribbon', '2026-12-11')), () => false);
    expect([...c].map(isoOfDayNum)).toEqual(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  });

  it('ignores a recipe, or a charm not used', () => {
    expect(uses({ ...row('streak-ward', '2026-12-09', '2026-12-08'), kind: 'recipe' }).size).toBe(0);
    expect(uses({ ...row('streak-ward', '2026-12-09'), usedDay: null }).size).toBe(0);
  });
});
