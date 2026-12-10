// Lighter weeks on this device: the ones taken lately, kept so the workout page can say "Lighter week" under the date
// without a request. The Coach page and the check-in card refresh it from the database (db.lighterWeeks) and update it
// when one is taken or undone; a change tells every screen showing it ('moonshot:lighter').

import type { LighterMark } from '@/frontend/data/plannerData';

const KEY = 'moonshot.lighterWeeks';
export const LIGHTER_EVENT = 'moonshot:lighter';

export function readLighter(): LighterMark[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LighterMark[]) : [];
  } catch {
    return [];
  }
}

export function writeLighter(list: LighterMark[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
  } catch {
    /* private mode: it just won't be remembered */
  }
  try {
    window.dispatchEvent(new Event(LIGHTER_EVENT));
  } catch {
    /* no window */
  }
}

/** The lighter week this day is in, if any. */
export const lighterOn = (iso: string): LighterMark | null => readLighter().find((m) => m.from <= iso && iso <= m.to) ?? null;

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const isoOfDate = (d: Date) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const isoAdd = (iso: string, n: number) => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return isoOfDate(d);
};
const mondayOf = (iso: string) => isoAdd(iso, -((parse(iso).getDay() + 6) % 7));

/** Next week, Monday to Sunday. */
export const nextWeek = (today: string) => {
  const from = isoAdd(mondayOf(today), 7);
  return { from, to: isoAdd(from, 6) };
};
/** Today to Sunday. */
export const restOfWeek = (today: string) => ({ from: today, to: isoAdd(mondayOf(today), 6) });

export const shortDay = (iso: string, weekday = false) =>
  parse(iso).toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), month: 'short', day: 'numeric' });

/** "Dec 14–20", "Dec 28 – Jan 3", "Dec 12" */
export function rangeText(from: string, to: string): string {
  if (from === to) return shortDay(from);
  const a = parse(from);
  const b = parse(to);
  return a.getMonth() === b.getMonth() ? shortDay(from) + '–' + b.getDate() : shortDay(from) + ' – ' + shortDay(to);
}

/** Whole weeks between the end of the last lighter week and today; null when there's never been one. */
export function weeksSince(marks: LighterMark[], today: string): number | null {
  const past = marks.filter((m) => m.from <= today).sort((x, y) => (x.to < y.to ? 1 : -1))[0];
  if (!past) return null;
  return Math.max(0, Math.floor((parse(today).getTime() - parse(past.to).getTime()) / (7 * 86_400_000)));
}
