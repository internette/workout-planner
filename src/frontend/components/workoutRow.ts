import type { DayStatus } from '@moonshot/design-system/status-dot';

// One workout row everywhere (docs/specs/spellbook.md rule 1a): the words and lines it shows.

/** How a folded Day view workout stands, in words (calendar rule 4): today's started one is Under way. */
export const dayStatusWord = (dot: DayStatus) =>
  dot === 'done' ? 'Done' : dot === 'partly' ? 'Under way' : dot === 'missed' || dot === 'shielded' ? 'Not done' : '';

/** A Spellbook workout's line: its count and length, then up to three target areas (spellbook rule 2). */
export const withAreas = (meta: string, areas: string[] = []) =>
  [meta, areas.slice(0, 3).join(', ')].filter(Boolean).join(' · ');

/** A Chronicle entry's label: its kind, then its day ("Stretching · Tue, Dec 15"), or just the day (chronicle rule 10). */
export const entryEyebrow = (kind: string, date: string) => [kind, date].filter(Boolean).join(' · ');

/** A row's line without "Completed · " in front: the Done on its right says so already. */
export const dropDone = (meta: string) => (meta || '').replace(/^Completed · /, '');
