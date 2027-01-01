// "Copy to other days" in a session's editor (docs/specs/workout-editor.md, rule 24), as plain data for the web and the
// phone: a switch, then a week strip from the session's own week on, with a dot for each workout already on a day.
// Pick any days but the session's own, past days too; the copies are saved with the edit (so they have it), start not
// done, and aren't part of a program.

import { DOW1 } from '../constants';
import { isoOf, longDay, monDay, plural, shortDay } from '../helpers';

export const COPY_NOTE = 'Each copy is this workout as you’ve edited it, ready to start.';

type OnDay = { name: string; stretch?: boolean; yoga?: boolean };

const dateOf = (iso: string) => {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(y, mo - 1, d);
};
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The days picked, without the session's own, each once, in order. */
export const copyDays = (picked: string[], ownIso: string) => [...new Set(picked)].filter((d) => d !== ownIso).sort();

/** "Sat, Nov 14", "Sat, Nov 14 and Mon, Nov 16", "Sat, Nov 14, Mon, Nov 16 and Tue, Nov 17". */
export function copyList(days: string[]) {
  const words = days.map((d) => shortDay(dateOf(d)));
  return words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}

/** The strip for `week` weeks from the session's own: its range, the seven days, how many are picked (and how many
 * of those are in other weeks), and a line for each day picked. `onDay` gives what else is on a day. */
export function copyWeek(o: { ownIso: string; week: number; picked: string[]; todayIso: string; workoutName: string; onDay: (iso: string) => OnDay[] }) {
  const own = dateOf(o.ownIso);
  const first = new Date(own.getFullYear(), own.getMonth(), own.getDate() - own.getDay() + 7 * o.week);
  const last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6);
  const days = copyDays(o.picked, o.ownIso);
  const from = isoOf(first);
  const to = isoOf(last);
  const away = days.filter((d) => d < from || d > to).length;
  return {
    range: monDay(first) + ' – ' + (first.getMonth() === last.getMonth() ? String(last.getDate()) : monDay(last)),
    pickedNote: days.length ? plural(days.length, 'day') + ' picked' + (away ? ' · ' + away + ' in other ' + (away === 1 ? 'week' : 'weeks') : '') : '',
    days: Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
      const iso = isoOf(dt);
      const others = o.onDay(iso);
      const isOwn = iso === o.ownIso;
      return {
        iso,
        letter: DOW1[dt.getDay()],
        num: dt.getDate(),
        own: isOwn,
        disabled: isOwn,
        on: !isOwn && o.picked.includes(iso),
        today: iso === o.todayIso,
        // A dot for each workout already on it: teal for a stretch or yoga, pink for the rest.
        dots: others.map((a) => (a.stretch || a.yoga ? ('calm' as const) : ('work' as const))),
        aria: longDay(dt) + (isOwn ? ', this session' : '') + (others.length ? ', ' + plural(others.length, 'workout') + ' on it' : ''),
      };
    }),
    picks: days.map((iso) => {
      const others = o.onDay(iso);
      return {
        iso,
        day: shortDay(dateOf(iso)),
        detail: others.some((a) => same(a.name, o.workoutName))
          ? 'It’s already on that day, so it would be there twice.'
          : others.length
            ? 'With ' + others.map((a) => a.name).join(', ')
            : 'Nothing else on it',
      };
    }),
  };
}

/** A day picked or unpicked. */
export const toggleDay = (picked: string[], iso: string) => (picked.includes(iso) ? picked.filter((d) => d !== iso) : picked.concat(iso));

/** What the notice says once saved, after "Changes saved.". */
export const copiedText = (days: string[], withWhatYouDid: boolean) => (days.length ? ' Copied to ' + copyList(days) + (withWhatYouDid ? ' with what you did.' : '.') : '');

/** Save's words while copying. */
export const copySaveLabel = (days: string[]) => 'Save and copy to ' + plural(days.length, 'day');
