// A new workout's days (workout editor spec, rules 21–22): from the day it's started on, the weekdays it goes on,
// Repeat weekly for some weeks, and a day gone by logged as done; what that adds, said the same way before and after
// saving. Shared by the web's editor and the phone's New workout; saving is each app's.

import { isoOf, longDay, monDay, plural, shortDay } from '../helpers';
import { DOWFULL } from '../constants';
import { DEFAULT_WEEKS, dayNames, pickedDays, planDays } from '../schedule';

/** "Tue, Sep 29, Thu, Oct 1 and Sat, Oct 3" (the year added for a day in another year than `year`). */
export const dayList = (dates: Date[], year: number) => {
  const each = dates.map((d) => shortDay(d) + (d.getFullYear() !== year ? ', ' + d.getFullYear() : ''));
  return each.length > 1 ? each.slice(0, -1).join(', ') + ' and ' + each[each.length - 1] : each[0] || '';
};

/** What adding it does: "every Tuesday and Thursday for 12 weeks, 24 sessions in all", "3 days", or the days. */
export const plannedText = (o: { dates: Date[]; skipped: number; repeat: boolean; days: number[]; weeks: number; year: number }) =>
  (o.repeat
    ? 'every ' + dayNames(o.days) + ' for ' + o.weeks + ' weeks, ' + plural(o.dates.length, 'session') + ' in all'
    : o.dates.length > 3
      ? plural(o.dates.length, 'day')
      : dayList(o.dates, o.year)) +
  (o.skipped ? ' (' + plural(o.skipped, 'day') + ' that already ' + (o.skipped === 1 ? 'has' : 'have') + ' it left out)' : '');

/** The notice once it's saved: on the calendar, or saved only. */
export const createdNotice = (name: string, scheduled: boolean, planned = '', many = false) =>
  scheduled
    ? '“' + name + '” is on ' + planned + '. ' + (many ? 'Those days have quests now.' : 'That day has a quest now.')
    : '“' + name + '” is written into your Spellbook.';

export interface NewDaysChoice {
  /** The day it's started on. */
  start: Date;
  /** Weekdays picked (0 = Sunday), or none for the start's own. */
  picked: number[] | null;
  repeat: boolean;
  weeks?: number;
  /** A day gone by: logged as done unless switched off. */
  logDone?: boolean;
  /** Add to calendar (off: saved only). */
  schedule: boolean;
  /** The name typed, to leave out days that already have it. */
  name: string;
  today: Date;
  /** Until the repeat-days migration has run, a weekly series keeps just the one weekday. */
  repeatDaysReady: boolean;
  has: (d: Date, name: string) => boolean;
}

/** The days a new workout goes on, and the lines that say so. */
export function newDays(c: NewDaysChoice) {
  const todayDate = new Date(c.today.getFullYear(), c.today.getMonth(), c.today.getDate());
  const pastDay = isoOf(c.start) < isoOf(todayDate);
  const logDone = pastDay && c.logDone !== false;
  const oneRepeatDay = !c.repeatDaysReady && c.repeat;
  const days = pickedDays(c.picked, c.start, pastDay || oneRepeatDay);
  const weeks = c.weeks || DEFAULT_WEEKS;
  const plan = planDays({ start: c.start, days, repeat: c.repeat, weeks, today: todayDate, has: (d) => c.has(d, c.name) });
  const manyDays = c.schedule && (c.repeat || plan.dates.length !== 1 || plan.dates[0].getTime() !== c.start.getTime());
  const year = c.start.getFullYear();
  const yearNote = year !== todayDate.getFullYear() ? ', ' + year : '';
  const planned = plannedText({ dates: plan.dates, skipped: plan.skipped, repeat: c.repeat, days, weeks, year });
  return {
    pastDay,
    logDone,
    days,
    weeks,
    dates: plan.dates,
    skipped: plan.skipped,
    manyDays,
    /** The weekdays show unless it's a day gone by or saved only. */
    showDays: !pastDay && !oneRepeatDay && c.schedule,
    /** Not repeating, and not just the one day: which days those are. */
    daysNote: !c.repeat && manyDays ? plan.dates.map((d) => shortDay(d)).join(' · ') : '',
    /** Repeating: how often, how many, and days that already have it. */
    repeatNote:
      'Every ' + dayNames(days) + ', ' + plural(plan.dates.length, 'session') + ' in all.' +
      (plan.skipped ? ' ' + plural(plan.skipped, 'day') + ' that already have it are left out.' : ''),
    planned,
    /** Under "Add to calendar": where it goes, or that it's only saved. */
    scheduleNote: !c.schedule
      ? 'Only saved to your Spellbook. You can add it to the calendar any time.'
      : manyDays
        ? 'Puts it on the calendar, and keeps it in your Spellbook.'
        : 'Puts it on ' + longDay(plan.dates[0] || c.start) + yearNote + ', and keeps it in your Spellbook.',
    /** Over "Or one from your Spellbook". */
    savedChoicesNote: 'Tap one to put it on ' + DOWFULL[c.start.getDay()] + ', ' + monDay(c.start) + yearNote + (logDone ? ', logged as done.' : '.'),
    /** What's sent with the workout. */
    send: { dates: c.schedule ? plan.dates.map(isoOf) : [], repeatDays: c.schedule && c.repeat ? days : [], done: c.schedule && logDone },
    notice: (savedName: string) => createdNotice(savedName, c.schedule, planned, plan.dates.length > 1),
  };
}
