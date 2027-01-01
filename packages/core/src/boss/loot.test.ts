import { accentOpen, lockedThemes, THEME_LOOT } from './loot';

// docs/specs/ranks-and-rewards.md, Boss loot (rule 15): Gold from the first boss (Hollow Moon), Peach from the third
// (Comet Hound). Locked themes are hidden, with a line saying which boss opens them.

describe('color themes as loot', () => {
  it('unlocks Gold with the first boss and Peach with the third', () => {
    expect(THEME_LOOT).toEqual([
      { accent: 'gold', k: 0 },
      { accent: 'peach', k: 2 },
    ]);
  });

  it('keeps them locked until that boss is beaten', () => {
    expect(accentOpen('gold', [])).toBe(false);
    expect(accentOpen('gold', [0])).toBe(true);
    expect(accentOpen('peach', [0, 1])).toBe(false);
    expect(accentOpen('peach', [0, 1, 2])).toBe(true);
  });

  it('leaves the other themes open', () => {
    expect(accentOpen('accent', [])).toBe(true);
    expect(accentOpen('teal', [])).toBe(true);
  });

  it('names the boss that opens each locked theme', () => {
    expect(lockedThemes([])).toEqual([
      { accent: 'gold', boss: 'The Hollow Moon' },
      { accent: 'peach', boss: 'The Comet Hound' },
    ]);
    expect(lockedThemes([0])).toEqual([{ accent: 'peach', boss: 'The Comet Hound' }]);
    expect(lockedThemes([0, 2])).toEqual([]);
  });
});
