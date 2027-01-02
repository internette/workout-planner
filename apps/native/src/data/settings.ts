import { useSyncExternalStore } from 'react';
import type { Accent } from '@moonshot/design-system/native';
import { keep, readKept } from './store';

// The settings kept on this phone, as the web keeps them in the browser (profile spec, rules 7–8 and 14): the color
// and light or dark, what leaving a workout does with its clock, the chime, and keeping the screen on. Read once when
// the app opens; every screen that uses one redraws when it changes.

export type LeaveChoice = 'ask' | 'run' | 'pause';
export interface PhoneSettings {
  /** Light or dark; null follows the phone's own setting until one is picked. */
  theme: 'light' | 'dark' | null;
  accent: Accent;
  leave: LeaveChoice;
  chime: boolean;
  awake: boolean;
  /** The Spellbook's equipment filter, remembered as the web remembers it in the browser. */
  equipment: string[];
  /** The calendar scan's card put aside with Not now (programs spec, rule 27), by what it found. */
  scanHidden: string | null;
  /** Health Connect is connected (phone-app spec, rule 67), and when it was last read. */
  healthOn: boolean;
  healthRead: number | null;
  /** Watch workouts put aside with Not this one (rule 69). */
  watchSkipped: string[];
  /** Watch workouts put on the plan with + Add (rule 70), so they aren't offered again before the plan shows them. */
  watchAdded: string[];
}

const DEFAULTS: PhoneSettings = { theme: null, accent: 'pink', leave: 'ask', chime: true, awake: true, equipment: [], scanHidden: null, healthOn: false, healthRead: null, watchSkipped: [], watchAdded: [] };
const NAME = 'settings';
let current: PhoneSettings = DEFAULTS;
const listeners = new Set<() => void>();

void readKept(NAME).then((saved) => {
  if (saved && typeof saved === 'object') {
    current = { ...DEFAULTS, ...(saved as Partial<PhoneSettings>) };
    listeners.forEach((fn) => fn());
  }
});

export function setSetting<K extends keyof PhoneSettings>(key: K, value: PhoneSettings[K]) {
  current = { ...current, [key]: value };
  listeners.forEach((fn) => fn());
  void keep(NAME, current);
}

export const settingsNow = () => current;

export function useSettings(): PhoneSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}
