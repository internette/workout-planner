import { RANK_XP, RANKS } from './constants';

// docs/specs/ranks-and-rewards.md, XP and ranks (rules 2–4).

describe('the rank ladder', () => {
  it('has 200 ranks, First spark to Eternal sovereign', () => {
    expect(RANKS).toHaveLength(200);
    expect(RANKS[0].name).toBe('First spark');
    expect(RANKS[199].name).toBe('Eternal sovereign');
  });

  it('gives ranks 1–19 their own names, then tiers of five sharing a title', () => {
    expect(RANKS[18].name).toBe('Celestial champion');
    const titles = RANKS.slice(19, 199).map((r) => r.name.split(' ').slice(1).join(' '));
    for (let t = 0; t < 36; t++) expect(new Set(titles.slice(t * 5, t * 5 + 5)).size).toBe(1);
    expect(new Set(titles).size).toBe(36);
  });

  it('has unique names', () => {
    expect(new Set(RANKS.map((r) => r.name)).size).toBe(200);
  });

  it('walks the tiers through every brand color six times', () => {
    const colorOf = (gem: string) => /--color-([a-z]+)/.exec(gem)?.[1];
    const tierColors = Array.from({ length: 36 }, (_, t) => colorOf(RANKS[19 + t * 5].gem));
    const six = tierColors.slice(0, 6);
    expect(new Set(six)).toEqual(new Set(['accent', 'periwinkle', 'teal', 'peach', 'gold', 'slate']));
    expect(tierColors).toEqual([...six, ...six, ...six, ...six, ...six, ...six]);
  });

  it('draws every rank in color tokens, never a hard-coded hex (rule 4)', () => {
    RANKS.forEach((r) => {
      expect(JSON.stringify(r)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(r.pill.background).toMatch(/^var\(--/);
    });
  });

  it("names the next rank by the next rank's first word", () => {
    for (let i = 19; i < 198; i++) expect(RANKS[i].next).toBe(RANKS[i + 1].name.split(' ')[0]);
  });
});

describe('the XP curve (rule 3)', () => {
  it('starts at 300 XP, about three sessions', () => {
    expect(RANK_XP[0]).toBe(300);
  });

  it('only ever goes up, in steps that grow', () => {
    for (let i = 1; i < RANK_XP.length; i++) {
      expect(RANK_XP[i]).toBeGreaterThan(RANK_XP[i - 1]);
      if (i > 1) expect(RANK_XP[i] - RANK_XP[i - 1]).toBeGreaterThanOrEqual(RANK_XP[i - 1] - RANK_XP[i - 2] - 50);
    }
  });

  it('grows steps ×1.2 up to 46,400 XP, then 1% a step', () => {
    expect(RANK_XP[18]).toBe(46400);
    const step = (i: number) => RANK_XP[i] - RANK_XP[i - 1];
    expect(step(10) / step(9)).toBeCloseTo(1.2, 1);
    expect(step(100) / step(99)).toBeCloseTo(1.01, 1);
  });

  it('puts Eternal sovereign at about 4.12 million XP', () => {
    expect(RANK_XP[199]).toBeGreaterThan(4.1e6);
    expect(RANK_XP[199]).toBeLessThan(4.15e6);
  });

  it('rounds every threshold to 50', () => {
    RANK_XP.forEach((x) => expect(x % 50).toBe(0));
  });
});
