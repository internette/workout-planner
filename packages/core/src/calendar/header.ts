import { DOWFULL, MON3, MONTHS } from '../constants';

// The top of the Calendar and the words on the Week view's rows (docs/specs/calendar.md, Where you find it and
// rules 13–15b, 18a).

export type CalendarView = 'Day' | 'Week' | 'Month';

/** How a day or a session went, as its status dot shows it (the design system's StatusDot draws each). */
export type DayStatus = 'done' | 'partly' | 'missed' | 'shielded' | 'planned' | 'rest';

/** What the dates row's arrows step by in each view. */
export const stepUnit = (view: CalendarView): 'day' | 'week' | 'month' => (view === 'Day' ? 'day' : view === 'Week' ? 'week' : 'month');

/** A week's range: "Dec 20 – 26", or "Dec 27 – Jan 2" across months. `start` is its Sunday. */
export function weekRange(start: Date) {
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const stamp = (d: Date) => MON3[d.getMonth()] + ' ' + d.getDate();
  return start.getMonth() === end.getMonth() ? stamp(start) + ' – ' + end.getDate() : stamp(start) + ' – ' + stamp(end);
}

/**
 * The dates row's title: the day ("Thursday, Dec 24"), the week ("Dec 20 – 26") or the month ("December") shown,
 * with the year when it isn't this one. A week is named by the year it starts in.
 */
export function datesTitle(view: CalendarView, day: Date, thisYear: number) {
  const year = (d: Date) => (d.getFullYear() !== thisYear ? String(d.getFullYear()) : '');
  if (view === 'Month') return [MONTHS[day.getMonth()], year(day)].filter(Boolean).join(' ');
  if (view === 'Week') {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate() - day.getDay());
    return [weekRange(start), year(start)].filter(Boolean).join(', ');
  }
  return [DOWFULL[day.getDay()] + ', ' + MON3[day.getMonth()] + ' ' + day.getDate(), year(day)].filter(Boolean).join(', ');
}

/** How a Week view row went, in words on its right; nothing for one still to come (rule 15). */
export function statusWord(dot: DayStatus) {
  return dot === 'done' ? 'Done' : dot === 'partly' ? 'Partly done' : dot === 'missed' || dot === 'shielded' ? 'Not done' : '';
}

/** Each program in the week, once, in the order its first workout comes, with where the week falls in it (rule 15). */
export function weekPrograms(rows: { program?: string; place?: string }[]) {
  const seen = new Map<string, string>();
  rows.forEach((r) => {
    if (r.program && !seen.has(r.program)) seen.set(r.program, r.place || '');
  });
  return Array.from(seen, ([name, place]) => (place ? name + ' · ' + place : name));
}
