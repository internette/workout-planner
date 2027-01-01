// Which session are you writing about? (docs/specs/chronicle.md, rule 3): the sessions of the last 60 days up to today
// with no entry yet, done ones first, then ones only planned, newest first within each, grouped This week, Last week,
// then Earlier. Shared rules: the phone app draws its picker from these, as the web's chronicle model does.

import { DOW3, MON3 } from '../constants';
import { idOf, minText, toMinutes } from '../helpers';
import { isDone } from '../streak/now';
import type { Entry, Model } from '../types';

export interface PickRow {
  id: string;
  iso: string;
  /** The day in two short lines: "TUE" over "15", or "Dec 15" when it isn't this month's (with a year when not this one). */
  dayTop: string;
  dayBottom: string;
  name: string;
  warmup: boolean;
  stretch: boolean;
  yoga: boolean;
  ride: boolean;
  run: boolean;
  /** "~50 min", a finished session's recorded time, or a ride's "12 mi · ~1 hr". */
  meta: string;
  status: 'Done' | 'Partly done' | 'Missed' | 'In progress' | 'Planned';
  done: boolean;
}

export interface PickList {
  groups: { label: 'This week' | 'Last week' | 'Earlier'; rows: PickRow[] }[];
  /** Nothing to list: what it says instead. */
  none: string;
}

const dateOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const isoOf = (x: Date) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');

/** `liveId` is the workout whose clock is running today, which counts as in progress before anything is ticked. */
export function sessionsToWrite(model: Pick<Model, 'entries' | 'DIARY' | 'EXV' | 'done' | 'rideDone'>, todayIso: string, liveId: string | null = null): PickList {
  const today = dateOf(todayIso);
  const sinceIso = isoOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60));
  const wkStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const lastWkStart = new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate() - 7);
  const doneOf = (av: Entry) => isDone(model as Model, av);
  const actual = (av: Entry) => (av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0);

  const rowOf = (iso: string, av: Entry): PickRow => {
    const id = idOf(av);
    const d = dateOf(iso);
    const done = doneOf(av);
    const ticked = (model.done[id] || []).filter((n) => (model.EXV[av.exKey] || []).some((e) => e.name === n)).length;
    const started = !av.ride && ticked > 0;
    const status: PickRow['status'] = done
      ? 'Done'
      : iso < todayIso
        ? started
          ? 'Partly done'
          : 'Missed'
        : started || liveId === id
          ? 'In progress'
          : 'Planned';
    const time = actual(av) ? minText(actual(av)) : av.time;
    const dist = av.ride ? (done && av.actual && av.actual.dist ? av.actual.dist : av.ride.dist) : '';
    return {
      id,
      iso,
      dayTop: DOW3[d.getDay()],
      dayBottom:
        d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth()
          ? String(d.getDate())
          : MON3[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== today.getFullYear() ? ' ' + d.getFullYear() : ''),
      name: av.name,
      warmup: !!av.warmup,
      stretch: !!av.stretch,
      yoga: !!av.yoga,
      ride: !!av.ride,
      run: !!(av.ride && av.ride.run),
      meta: av.ride && dist ? dist + ' mi · ' + time : time,
      status,
      done,
    };
  };

  const left = model.entries
    .filter((x) => x.iso <= todayIso && x.iso >= sinceIso && !model.DIARY[idOf(x.av)])
    .map((x) => rowOf(x.iso, x.av))
    .sort((a, b) => (a.iso < b.iso ? 1 : a.iso > b.iso ? -1 : 0));
  const groups: PickList['groups'] = [];
  [...left.filter((x) => x.done), ...left.filter((x) => !x.done)].forEach((x) => {
    const d = dateOf(x.iso);
    const label = d >= wkStart ? 'This week' : d >= lastWkStart ? 'Last week' : 'Earlier';
    let g = groups.find((y) => y.label === label);
    if (!g) groups.push((g = { label, rows: [] }));
    g.rows.push(x);
  });
  const order = ['This week', 'Last week', 'Earlier'];
  groups.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  return {
    groups,
    none: model.entries.some((x) => x.iso <= todayIso)
      ? 'Every session from the last 60 days already has an entry.'
      : 'No sessions to write about yet. Plan one, and once its day comes it shows up here.',
  };
}
