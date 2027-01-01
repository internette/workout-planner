// The phone's home screen widget, before a workout starts (phone-app spec, rule 28; widget option B): today's date
// and streak, today's workout with how many exercises and how long, the week so far, and Start (or Keep going). The
// widget is drawn from this: plain words, worked out in the app, since Android draws widgets on its own.
import { DOW1 } from '../constants';
import { dayShort, monDay, plural } from '../helpers';
import type { Model } from '../types';
import { dayView, weekStrip } from '../calendar/day';
import type { DayStatus } from '../calendar/header';
import { streakNow } from '../streak/now';

export interface WidgetToday {
  /** "Today · Fri, Jan 1". */
  date: string;
  /** "12 day streak", or '' with none running. */
  streak: string;
  /** Today's workout, the one to do next if there are several; "Rest day" with none. */
  title: string;
  /** "4 exercises · ~45 min", "2 of 4 done · ~45 min", "Completed · 48 min", or the rest day's line. */
  detail: string;
  /** What Start opens, or null on a rest day. */
  id: string | null;
  /** "Start", "Keep going", "Open", or '' on a rest day. */
  button: '' | 'Start' | 'Keep going' | 'Open';
  /** "+ 1 more today" when there's more than one workout, else ''. */
  more: string;
  /** Sunday to Saturday: its letter, how it stands, and whether it's today. */
  week: { letter: string; status: DayStatus; today: boolean }[];
}

export function widgetToday(model: Model, todayIso: string): WidgetToday {
  const [y, m, d] = todayIso.split('-').map(Number);
  const at = new Date(y, m - 1, d);
  const cards = dayView(model, todayIso, todayIso).groups.flatMap((g) => g.cards);
  // The one to do next: one under way, else the first not done, else the last one.
  const card = cards.find((c) => c.dot === 'partly') || cards.find((c) => c.dot !== 'done') || cards[cards.length - 1] || null;
  const n = streakNow(model, todayIso);
  return {
    date: 'Today · ' + dayShort(at) + ', ' + monDay(at),
    streak: n > 0 ? n + ' day streak' : '',
    title: card ? card.name : 'Rest day',
    // Not started, the Day view says only its time, with the exercises listed under it; here there's room for one line.
    detail: !card ? 'Nothing planned. The streak holds.' : card.dot === 'planned' && !card.isRide ? plural(card.exercises.length, 'exercise') + ' · ' + card.meta : card.meta,
    id: card ? card.id : null,
    button: !card ? '' : card.dot === 'done' ? 'Open' : card.dot === 'partly' ? 'Keep going' : 'Start',
    more: cards.length > 1 ? '+ ' + (cards.length - 1) + ' more today' : '',
    week: weekStrip(model, todayIso, todayIso).map((w) => ({ letter: DOW1[w.weekday], status: w.status, today: w.today })),
  };
}
