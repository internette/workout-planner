import { useSyncExternalStore } from 'react';

// Boss loot: what beating a boss gives besides its XP and its Lunar Find. Every boss gives its crest, which can be worn
// on the profile picture; a few also unlock a color theme in Settings → Color. Nothing is stored: both follow from the
// bosses beaten, which are worked out from the saved workouts. Which crest is worn is kept in this browser, as the
// color theme is.

// The color themes are shared with the phone, in core.
export { THEME_LOOT, accentOpen, lockedThemes } from '@moonshot/core/boss/loot';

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
