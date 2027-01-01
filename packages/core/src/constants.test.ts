import { ICON_KEYS, ICON_NAMES, RANK_LADDER, RANK_XP } from './constants';

// docs/specs/ranks-and-rewards.md, XP and ranks (rules 2–4): the ladder as the shared rules hold it, with each rank's
// color, which each app turns into its own look.

describe('the shared rank ladder', () => {
  it('has 200 ranks and an XP mark for each', () => {
    expect(RANK_LADDER).toHaveLength(200);
    expect(RANK_XP).toHaveLength(200);
  });

  it('walks the brand colors six times above Celestial champion, a tier of five at a time', () => {
    const order = ['accent', 'periwinkle', 'teal', 'peach', 'gold', 'slate'];
    const tiers = RANK_LADDER.slice(19, 199).map((r) => r.color);
    for (let t = 0; t < 36; t++) {
      expect(new Set(tiers.slice(t * 5, t * 5 + 5))).toEqual(new Set([order[t % 6]]));
    }
  });

  it('draws the top rank in the gem, and no other', () => {
    expect(RANK_LADDER[199]).toMatchObject({ name: 'Eternal sovereign', color: 'gem' });
    expect(RANK_LADDER.filter((r) => r.color === 'gem')).toHaveLength(1);
  });
});

describe('workout icons', () => {
  it('offers every named icon, dumbbell first', () => {
    expect(ICON_KEYS[0]).toBe('h');
    expect(ICON_KEYS.every((k) => ICON_NAMES[k])).toBe(true);
  });
});
