import { isoOf, plural } from "../helpers";
import { DEFAULT_WEEKS, dayNames, pickedDays, planDays } from "../schedule";

// A session's Repeat weekly in Edit (workout editor spec, rules 21, 23 and 30): the weekdays it repeats on from its
// day, for 4, 8 or 12 weeks, leaving out weeks gone by and days that already have it; the line under the switch, and
// what the notice adds once saved. A session in a weekly series or a program can't repeat (it already does). Shared by
// the web's editor and the phone's Edit; saving is each app's.

export interface RepeatChoice {
  /** The session's day. */
  start: Date;
  /** Weekdays picked (0 = Sunday), or none for the session's own. */
  picked: number[] | null;
  weeks?: number;
  /** The workout's name, to leave out days that already have it. */
  name: string;
  today: Date;
  /** Until the repeat-days migration has run, a weekly series keeps just the one weekday. */
  repeatDaysReady: boolean;
  has: (d: Date, name: string) => boolean;
}

/** Whether a session can be set repeating: not one already in a weekly series or a program. */
export const canRepeat = (s: { series?: unknown; program?: unknown }) =>
  !s.series && !s.program;

/** A session's repeats: the days after it, the weekdays, and the line under the switch. */
export function sessionRepeat(c: RepeatChoice) {
  const today = new Date(
    c.today.getFullYear(),
    c.today.getMonth(),
    c.today.getDate(),
  );
  const pastDay = isoOf(c.start) < isoOf(today);
  const oneDay = !c.repeatDaysReady;
  const days = pickedDays(c.picked, c.start, pastDay || oneDay);
  const weeks = c.weeks || DEFAULT_WEEKS;
  const plan = planDays({
    start: c.start,
    days,
    repeat: true,
    weeks,
    today,
    has: (d) => c.has(d, c.name),
  });
  const dates = plan.dates.filter((d) => d.getTime() !== c.start.getTime());
  return {
    days,
    weeks,
    /** The dates it adds, as saved. */
    dates: dates.map(isoOf),
    /** The weekdays to pick from show unless it's a day gone by, or the database keeps only one weekday yet. */
    showDays: !pastDay && !oneDay,
    note: dates.length
      ? "Adds this workout every " +
        dayNames(days) +
        " after this one, " +
        plural(dates.length, "more session") +
        "."
      : "The weeks after this one have gone by or already have it.",
  };
}

/** What the "Changes saved." notice adds once the repeats are on the calendar. */
export const repeatSaved = (days: number[], added: number) =>
  added
    ? " Repeats every " +
      dayNames(days) +
      ", " +
      plural(added, "more session") +
      " on the calendar."
    : "";

/** A session already in a weekly series: when it repeats, and where to stop it. */
export const seriesNote = (days: number[]) =>
  "Part of a weekly series: it repeats every " +
  dayNames(days) +
  ". To stop the repeats, tap “Weekly series” on this session’s page.";
