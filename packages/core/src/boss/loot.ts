// Boss loot's color themes (ranks-and-rewards spec; profile spec rule 7): Gold and Peach join Settings → Color once
// their boss is beaten. Nothing is stored: it follows from the bosses beaten. Shared by the web and the phone.
import { bossName } from './bosses';

/** The color themes that are boss loot, and the boss (an index into BOSS_NAMES) that unlocks each. */
export const THEME_LOOT: { accent: 'gold' | 'peach'; k: number }[] = [
  { accent: 'gold', k: 0 },
  { accent: 'peach', k: 2 },
];

/** Whether a color theme can be picked, given the bosses beaten. The others are always open. */
export const accentOpen = (accent: string, won: readonly number[]) => {
  const loot = THEME_LOOT.find((x) => x.accent === accent);
  return !loot || won.includes(loot.k);
};

/** The color themes still locked, each with the boss that opens it, for the line under the swatches. */
export const lockedThemes = (won: readonly number[]) =>
  THEME_LOOT.filter((x) => !won.includes(x.k)).map((x) => ({ accent: x.accent, boss: bossName(x.k) }));
