// The Calendar's Week and Month views, worked out from the plan (docs/specs/calendar.md, rules 13–22): a row per
// workout with how it went, rest days gone by folded into one line, the programs in the week, Week sealed; and the
// month's grid of days with each day's marker. Shared rules: the phone app draws its Week and Month views from these,
// as the web's calendar stage does. No screen code here.

import { DOW3, MON3, MONTHS } from '../constants';
import { idOf } from '../helpers';
import { programPlace } from '../programs';
import type { Entry, Model } from '../types';
import { dayNumOfIso } from '../moonwalk/effects';
import { isDone } from '../streak/now';
import { shieldsFromPlan } from '../streak/shields';
import { dayView, typeLabelOf } from './day';
import { statusWord, weekPrograms, type DayStatus } from './header';

const isoOf = (x: Date) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export type WeekRow =
  | {
      kind: 'rest';
      /** "THU 15", or rest days gone by back to back, "THU 15 – SAT 17"; "· TODAY" on today. */
      label: string;
      /** How many days the line stands for ("Rest days" when more than one). */
      days: number;
      today: boolean;
      /** Today or a day ahead: Add puts a workout on it. */
      addIso: string | null;
    }
  | {
      kind: 'workout';
      id: string;
      iso: string;
      label: string;
      /** Only a day's first row carries its label. */
      showLabel: boolean;
      today: boolean;
      name: string;
      typeLabel: string;
      meta: string;
      dot: DayStatus;
      /** "Done", "Partly done", "Not done", or nothing for one still to come (rule 15). */
      status: string;
      done: boolean;
      isRide: boolean;
      /** A miss a streak shield covers says "Shield used" by its date (rule 15a). */
      shielded: boolean;
      program: string;
      place: string;
    };

export interface WeekView {
  rows: WeekRow[];
  /** Each program in the week, once: "Beginner Lifting 2 · Week 4 of 4". */
  programs: string[];
  /** Push this week back: this week or one ahead, with a workout still to do (rule 16a). */
  canPush: boolean;
  /** Save as program: a week with workouts, once programs can be saved. */
  canSave: boolean;
  /** Week sealed (rule 17): every workout done, with its note, and See your week for the week today is in. */
  sealed: { note: string; thisWeek: boolean } | null;
  /** Nothing planned this week (rule 18). */
  empty: boolean;
}

/** Done, partly done (a day gone by with something done), missed, or planned: how one workout went. */
function dotOf(model: Model, av: Entry, past: boolean): DayStatus {
  if (isDone(model, av)) return 'done';
  if (!past) return 'planned';
  const id = idOf(av);
  const list = model.EXV[av.exKey] || [];
  const doneN = av.ride ? 0 : list.filter((e) => (model.done[id] || []).includes(e.name)).length;
  const actual = av.actual ? Number(av.actual.hrs || 0) * 60 + Number(av.actual.mins || 0) : 0;
  return doneN > 0 || actual > 0 ? 'partly' : 'missed';
}

/** The days a streak shield covers, by day number. */
const shieldsOf = (model: Model, todayIso: string) =>
  shieldsFromPlan(model, Number(todayIso.slice(0, 4)), dayNumOfIso(todayIso), (av) => isDone(model, av));

/** The Week view for the week (Sunday to Saturday) that `dayIso` is in. */
export function weekView(model: Model, dayIso: string, todayIso: string): WeekView {
  const at = fromIso(dayIso);
  const start = new Date(at.getFullYear(), at.getMonth(), at.getDate() - at.getDay());
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const shown = at.getMonth();
  const shields = shieldsOf(model, todayIso);
  const labelOf = (d: Date, iso: string) =>
    DOW3[d.getDay()] + ' ' + (d.getMonth() === shown ? '' : MON3[d.getMonth()].toUpperCase() + ' ') + d.getDate() + (iso === todayIso ? ' · TODAY' : '');

  const rows: WeekRow[] = [];
  let firstOfRun = '';
  for (const d of days) {
    const iso = isoOf(d);
    const past = iso < todayIso;
    const label = labelOf(d, iso);
    const onDay = model.entries.filter((e) => e.iso === iso).map((e) => e.av);
    if (!onDay.length) {
      const last = rows[rows.length - 1];
      // Rest days gone by, back to back, share one line; each end says itself as its own line would.
      if (past && last && last.kind === 'rest' && !last.addIso && !last.today) {
        last.label = firstOfRun + ' – ' + label;
        last.days += 1;
      } else {
        firstOfRun = label;
        rows.push({ kind: 'rest', label, days: 1, today: iso === todayIso, addIso: past ? null : iso });
      }
      continue;
    }
    const cards = dayView(model, iso, todayIso).groups.flatMap((g) => g.cards);
    onDay.forEach((av, i) => {
      const id = idOf(av);
      const dot = dotOf(model, av, past);
      const card = cards.find((c) => c.id === id);
      rows.push({
        kind: 'workout',
        id,
        iso,
        label,
        showLabel: i === 0,
        today: iso === todayIso,
        name: av.name,
        typeLabel: typeLabelOf(av),
        // Done says so on its right, so the line doesn't start with it too.
        meta: (card ? card.meta : '').replace(/^Completed · /, ''),
        dot,
        status: statusWord(dot),
        done: dot === 'done',
        isRide: !!av.ride,
        shielded: dot === 'missed' && shields.has(dayNumOfIso(iso)),
        program: av.program ? av.program.name : '',
        place: av.program ? programPlace(av.program) : '',
      });
    });
  }

  const workouts = rows.filter((r): r is Extract<WeekRow, { kind: 'workout' }> => r.kind === 'workout');
  const endIso = isoOf(days[6]);
  const startIso = isoOf(days[0]);
  const sealed =
    workouts.length && workouts.every((r) => r.done)
      ? {
          note: (workouts.length === 1 ? 'Its one session done.' : 'All ' + workouts.length + ' sessions done.') + ' Every quest this week is cleared.',
          thisWeek: todayIso >= startIso && todayIso <= endIso,
        }
      : null;
  return {
    rows,
    programs: weekPrograms(workouts),
    canPush: !!model.programsReady && endIso >= todayIso && workouts.some((r) => !r.done),
    canSave: !!model.programsReady && workouts.length > 0,
    sealed,
    empty: workouts.length === 0,
  };
}

export interface MonthCell {
  /** Padding before the 1st and after the last day. */
  blank: boolean;
  iso: string;
  day: number;
  picked: boolean;
  today: boolean;
  /** Something on it. */
  has: boolean;
  /** How the tile is drawn: picked, missed, planned (something on it), or a rest day. */
  tone: 'selected' | 'missed' | 'planned' | 'rest';
  dot: DayStatus;
  /** What the day's name says after its date: "completed", "partly done, 1 of 2 workouts done", "missed, shielded". */
  words: string;
}

export interface MonthView {
  cells: MonthCell[];
  /** Under the grid: "3" and "of 12 done in January", or "—" and "nothing planned yet". */
  done: string;
  doneUnit: string;
  empty: boolean;
  monthName: string;
  /** The key's statuses: Shield used only in a month that has one (rule 20a). */
  key: [DayStatus, string][];
}

/** The key under the grid: each status with its name. */
export const STATUS_KEY: [DayStatus, string][] = [
  ['planned', 'Planned'],
  ['done', 'Done'],
  ['partly', 'Partly'],
  ['missed', 'Not done'],
  ['shielded', 'Shield used'],
  ['rest', 'Rest'],
];

/** The Month view for the month `dayIso` is in; `dayIso` is the picked day. */
export function monthView(model: Model, dayIso: string, todayIso: string): MonthView {
  const at = fromIso(dayIso);
  const y = at.getFullYear();
  const mo = at.getMonth();
  const dim = new Date(y, mo + 1, 0).getDate();
  const lead = new Date(y, mo, 1).getDay();
  const shields = shieldsOf(model, todayIso);
  const cells: MonthCell[] = [];
  const inMonth: Entry[] = [];
  for (let i = 0; i < Math.ceil((lead + dim) / 7) * 7; i++) {
    const day = i - lead + 1;
    if (day < 1 || day > dim) {
      cells.push({ blank: true, iso: '', day: 0, picked: false, today: false, has: false, tone: 'rest', dot: 'rest', words: '' });
      continue;
    }
    const iso = isoOf(new Date(y, mo, day));
    const list = model.entries.filter((e) => e.iso === iso).map((e) => e.av);
    inMonth.push(...list);
    const today = iso === todayIso;
    const past = iso < todayIso;
    const picked = iso === dayIso;
    const all = list.length > 0 && list.every((av) => isDone(model, av));
    const part = !!list.length && !all && !today && past && list.some((av) => dotOf(model, av, true) !== 'missed');
    const missed = !!list.length && !all && !today && past && !part;
    const shield = missed && shields.has(dayNumOfIso(iso));
    const several = list.length > 1 ? list.length + ' workouts, ' : '';
    const partText =
      !part
        ? ''
        : list.length > 1
        ? list.filter((av) => isDone(model, av)).length + ' of ' + list.length + ' workouts done'
        : (() => {
            const av = list[0];
            const ex = model.EXV[av.exKey] || [];
            return ex.filter((e) => (model.done[idOf(av)] || []).includes(e.name)).length + ' of ' + ex.length + ' exercises done';
          })();
    cells.push({
      blank: false,
      iso,
      day,
      picked,
      today,
      has: list.length > 0,
      tone: picked ? 'selected' : missed ? 'missed' : list.length ? 'planned' : 'rest',
      dot: part ? 'partly' : all ? 'done' : shield ? 'shielded' : missed ? 'missed' : list.length ? 'planned' : 'rest',
      words:
        (list.length ? several : '') +
        (all ? 'completed' : part ? 'partly done, ' + partText : shield ? 'missed, shielded' : missed ? 'missed' : list.length ? 'planned' : 'rest day') +
        (today ? ', today' : ''),
    });
  }
  const doneN = inMonth.filter((av) => isDone(model, av)).length;
  return {
    cells,
    done: inMonth.length ? String(doneN) : '—',
    doneUnit: inMonth.length ? 'of ' + inMonth.length + ' done in ' + MONTHS[mo] : 'nothing planned yet',
    empty: inMonth.length === 0,
    monthName: MONTHS[mo] + (y !== Number(todayIso.slice(0, 4)) ? ' ' + y : ''),
    key: STATUS_KEY.filter(([s]) => s !== 'shielded' || cells.some((c) => c.dot === 'shielded')),
  };
}
