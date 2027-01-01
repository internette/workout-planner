// The Chronicle's list of entries (docs/specs/chronicle.md, rules 10–11): newest first under their months, each with
// the kind and day, the session and the start of its note, filtered by Show entries from (All, Week, 30 days, Range).
// Shared rules: the phone app draws its Chronicle from these, as the web's chronicle model does. No screen code here.

import { DOW3, MON3, MONTHS } from '../constants';
import { plural } from '../helpers';
import type { Model, Mood } from '../types';

export type ChronicleScope = 'all' | 'week' | 'month' | 'range';

export const CHRONICLE_SCOPES: { value: ChronicleScope; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: '30 days' },
  { value: 'range', label: 'Range' },
];

export interface ChronicleRow {
  id: string;
  /** "Stretching · Tue, Dec 15", or just the day for a plain workout; another year's says which. */
  eyebrow: string;
  name: string;
  note: string;
  mood: Mood | null;
  rpe: number;
  aria: string;
}

export interface ChronicleList {
  /** Beside the title: "12 entries", or with a filter on, "3 of 12 entries". */
  count: string;
  months: { label: string; note: string; rows: ChronicleRow[] }[];
  /** Nothing written at all: "Your story starts here". */
  blank: boolean;
  /** Nothing in the filter: what it says. */
  empty: string;
  /** Read out when the filter changes how many show. */
  results: string;
}

const isoOf = (x: Date) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');

/** The dates a scope covers: this Sunday-to-Saturday week, or the last 30 days to today; a range keeps what's picked
 * (30 days back to today until something is). */
export function scopeDates(scope: ChronicleScope, todayIso: string, from = '', to = ''): { from: string; to: string } {
  const [y, m, d] = todayIso.split('-').map(Number);
  const today = new Date(y, m - 1, d);
  const back30 = isoOf(new Date(y, m - 1, d - 29));
  if (scope === 'week') {
    const start = new Date(y, m - 1, d - today.getDay());
    return { from: isoOf(start), to: isoOf(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)) };
  }
  if (scope === 'month') return { from: back30, to: todayIso };
  if (scope === 'range') return { from: from || back30, to: to || todayIso };
  return { from: '', to: '' };
}

/** The list for a scope and its dates. An entry's date is its workout's, counted from January of today's year. */
export function chronicleList(model: Pick<Model, 'DIARY' | 'entries'>, scope: ChronicleScope, from: string, to: string, todayIso: string): ChronicleList {
  const Y = Number(todayIso.slice(0, 4));
  const all = Object.keys(model.DIARY).sort((a, b) => model.DIARY[b].m * 100 + model.DIARY[b].d - (model.DIARY[a].m * 100 + model.DIARY[a].d));
  const shown = all.filter((id) => {
    const e = model.DIARY[id];
    const iso = isoOf(new Date(Y, e.m, e.d));
    return !(from && iso < from) && !(to && iso > to);
  });
  const byId = new Map(model.entries.map((x) => [x.av.id, x.av]));
  const months: ChronicleList['months'] = [];
  for (const id of shown) {
    const en = model.DIARY[id];
    const dt = new Date(Y, en.m, en.d);
    const yr = dt.getFullYear() !== Y ? ' ' + dt.getFullYear() : '';
    const av = byId.get(id);
    const kind = av ? [av.warmup ? 'Warm-up' : '', av.stretch ? 'Stretching' : '', av.yoga ? 'Yoga' : ''].filter(Boolean).join(' · ') : '';
    const date = DOW3[dt.getDay()].charAt(0) + DOW3[dt.getDay()].slice(1).toLowerCase() + ', ' + MON3[dt.getMonth()] + ' ' + en.d + yr;
    const name = en.workout || (av ? av.name : '') || 'Workout';
    const month = MONTHS[dt.getMonth()] + yr;
    const row: ChronicleRow = {
      id,
      eyebrow: [kind, date].filter(Boolean).join(' · '),
      name,
      note: en.note || '',
      mood: en.mood,
      rpe: en.rpe,
      aria: date + ': ' + name + ', ' + (en.mood || 'No mood') + (en.rpe ? ', effort ' + en.rpe + ' of 5' : ''),
    };
    const last = months[months.length - 1];
    if (last && last.label === month) last.rows.push(row);
    else months.push({ label: month, note: '', rows: [row] });
  }
  months.forEach((g) => (g.note = plural(g.rows.length, 'entry', 'entries')));
  return {
    count: (scope !== 'all' ? shown.length + ' of ' : '') + plural(all.length, 'entry', 'entries'),
    months,
    blank: all.length === 0,
    empty: !shown.length
      ? scope === 'week'
        ? 'Nothing written this week yet.'
        : scope === 'month'
          ? 'Nothing written in the last 30 days.'
          : scope === 'range'
            ? 'Nothing written down in that stretch.'
            : 'Nothing written yet. After your next workout, jot down how it felt.'
      : '',
    results: plural(shown.length, 'entry', 'entries') + ' shown.',
  };
}
