import { useEffect, useSyncExternalStore } from 'react';
import { wornCrest } from '@moonshot/core/boss/trophies';
import { keep, readKept } from '../data/store';

// Boss loot's crest, as the web keeps it (ranks-and-rewards spec; profile spec, rule 2): which beaten boss's crest is
// worn on the profile picture. Kept on this phone, as the web keeps it in the browser; it shows only while its boss is
// beaten, so another account's crest on this phone doesn't.

const FILE = 'moonshot-crest';
let kept: unknown = null;
let loaded = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

function load() {
  if (loaded) return;
  loaded = true;
  void readKept(FILE).then((v) => {
    kept = v;
    tell();
  });
}

/** Wears a crest (or takes it off, with null). */
export function wearCrest(k: number | null) {
  kept = k;
  loaded = true;
  void keep(FILE, k);
  tell();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The crest worn, if its boss has been beaten. */
export function useWornCrest(won: readonly number[] | undefined): number | null {
  useEffect(load, []);
  const v = useSyncExternalStore(subscribe, () => kept);
  return wornCrest(v, won ?? []);
}
