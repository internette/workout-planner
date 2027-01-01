import { useSyncExternalStore } from 'react';
import type { Accent } from '@moonshot/design-system/theme';
import { bossName } from '@moonshot/core/boss/bosses';

// Boss loot: what beating a boss gives besides its XP and its Lunar Find. Every boss gives its crest, which can be worn
// on the profile picture; a few also unlock a color theme in Settings → Color. Nothing is stored: both follow from the
// bosses beaten, which are worked out from the saved workouts. Which crest is worn is kept in this browser, as the
// color theme is.

/** The color themes that are boss loot, and the boss (an index into BOSS_NAMES) that unlocks each. */
export const THEME_LOOT: { accent: Accent; k: number }[] = [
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

const CREST_KEY = 'moonshot.crest';
const listeners = new Set<() => void>();

const readCrest = (): number | null => {
  try {
    const raw = localStorage.getItem(CREST_KEY);
    const k = raw == null ? NaN : Number(raw);
    return Number.isInteger(k) && k >= 0 ? k : null;
  } catch {
    return null;
  }
};

/** Wears a crest (or takes it off, with null). Saved in this browser. */
export function wearCrest(k: number | null) {
  try {
    if (k == null) localStorage.removeItem(CREST_KEY);
    else localStorage.setItem(CREST_KEY, String(k));
  } catch {
    // Storage blocked: nothing is kept, and the badge stays as it was.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', l);
  };
};

/** The crest worn, if its boss has been beaten: a crest from another account on this browser doesn't show. */
export function useWornCrest(won: readonly number[] | undefined): number | null {
  const k = useSyncExternalStore(subscribe, readCrest, () => null);
  return k != null && won?.includes(k) ? k : null;
}
