// A saved or built-in workout's "Add to calendar" (spellbook spec, rules 15 and 17), as the phone's sheet shows it:
// the day it starts on, the weekdays, repeating for some weeks, logging a day gone by as done, what it will add, and
// the lifts that were different last time. It follows the web app's Spellbook (features/spellbook/model.ts) word for
// word. Saving is the app's own.
import { MONTHS } from '../constants';
import { fromIso, isoOf, longDay, plural } from '../helpers';
import { lastOffers, type LastOffer } from '../lastNumbers';
import { DEFAULT_WEEKS, dayNames, pickedDays, planDays } from '../schedule';
import type { BuiltinWorkout, Model, WorkoutSummary } from '../types';

export interface ScheduleChoice {
  date: string; // "2027-01-06", or '' before one is picked
  repeat: boolean;
  weeks?: number;
  days?: number[] | null;
  logDone?: boolean;
}

export interface ScheduleSheet {
  title: string;
  name: string;
  showDays: boolean;
  days: number[];
  weeks: number;
  showLogDone: boolean;
  logDone: boolean;
  note: string;
  canAdd: boolean;
  /** What's sent: the workout (a built-in one's own id), the dates, the weekdays it repeats on, and a day gone by's ticks. */
  send: { workoutId: string; builtin: boolean; dates: string[]; repeatDays: number[]; done: { exercises: string[] } | null };
  /** The lifts that were different last time: "Pick up where you left off?" is asked first when there are any. */
  offers: LastOffer[];
  /** What the page says afterwards, with or without last numbers. */
  doneText: (withLast: boolean) => string;
  /** The first day it goes on, to go and see. */
  firstIso: string;
}

export function scheduleSheet(model: Model, id: string, choice: ScheduleChoice, today: Date): ScheduleSheet | null {
  const own = model.workouts.find((w) => w.id === id);
  const bw = own ? null : (model.builtinWorkouts || []).find((w) => w.id === id) || null;
  const chosen: WorkoutSummary | BuiltinWorkout | null = own || bw;
  if (!chosen) return null;
  const builtin = !!bw;
  const mine = builtin ? model.workouts.find((x) => x.name.trim().toLowerCase() === chosen.name.trim().toLowerCase()) || null : null;
  const Y = today.getFullYear();
  const todayDate = new Date(Y, today.getMonth(), today.getDate());
  const todayIso = isoOf(todayDate);
  const schedDate = /^\d{4}-\d{2}-\d{2}$/.test(choice.date) ? fromIso(choice.date) : null;
  const schedWhen = schedDate ? longDay(schedDate) + (schedDate.getFullYear() !== Y ? ', ' + schedDate.getFullYear() : '') : '';
  const schedPast = !!schedDate && schedDate < todayDate;
  const logPast = schedPast && choice.logDone !== false;
  const hasOn = (d: Date) => model.entries.some((x) => x.iso === isoOf(d) && x.av.name === chosen.name);
  // Until the repeat-days migration has run, a weekly series keeps just the one weekday it's started on.
  const oneRepeatDay = !model.repeatDaysReady && choice.repeat;
  const days = schedDate ? pickedDays(choice.days, schedDate, schedPast || oneRepeatDay) : [];
  const weeks = choice.weeks || DEFAULT_WEEKS;
  const plan = schedDate ? planDays({ start: schedDate, days, repeat: choice.repeat, weeks, today: todayDate, has: hasOn }) : { dates: [], skipped: 0 };
  const repeatDays = plan.dates.slice(1);
  const lastRepeat = repeatDays[repeatDays.length - 1];
  const md = (d: Date) => MONTHS[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== Y ? ', ' + d.getFullYear() : '');
  const first = plan.dates[0] || schedDate;
  const firstWhen = first ? longDay(first) + (first.getFullYear() !== Y ? ', ' + first.getFullYear() : '') : '';
  const repeatText = !lastRepeat
    ? ''
    : choice.repeat
      ? 'every ' + dayNames(days) + ' through ' + md(lastRepeat)
      : 'on ' + (repeatDays.length > 1 ? repeatDays.slice(0, -1).map(md).join(', ') + ' and ' : '') + md(lastRepeat);
  // A running program already puts it on the calendar: said, so it isn't added on top of that by mistake.
  const byProgram = model.entries.filter((x) => x.av.name === chosen.name && x.av.program && x.iso >= todayIso);
  const programNote = byProgram.length
    ? ' “' + chosen.name + '” is already on ' + dayNames(Array.from(new Set(byProgram.map((x) => fromIso(x.iso).getDay())))).replace(/day\b/g, 'days') + ' in ' + byProgram[0].av.program!.name + '.'
    : '';
  const note = !schedDate
    ? 'Pick a day.'
    : (repeatDays.length
        ? firstWhen + ', then ' + repeatText + ': ' + plan.dates.length + ' sessions in all.'
        : choice.repeat
          ? 'Just ' + firstWhen + '. The weeks after have gone by or already have it.'
          : 'Just ' + firstWhen + '.') +
      (plan.skipped ? ' ' + plural(plan.skipped, 'day') + ' that already ' + (plan.skipped === 1 ? 'has' : 'have') + ' it left out.' : '') +
      (days.includes(schedDate.getDay()) && hasOn(schedDate) ? ' “' + chosen.name + '” is already on that day, so it would be there twice.' : programNote) +
      (schedPast ? (logPast ? ' ' + schedWhen + ' goes on the calendar as done.' : ' ' + schedWhen + ' has gone by, so it will show as missed.') : '');
  const lifts = chosen.kind === 'ride' ? [] : (mine ? model.EX[mine.name] : bw ? bw.list : model.EX[chosen.name]) || [];
  const saving = builtin && !mine;
  return {
    title: 'Add “' + chosen.name + '” to the calendar',
    name: chosen.name,
    showDays: !!schedDate && !schedPast && !oneRepeatDay,
    days,
    weeks,
    showLogDone: schedPast,
    logDone: logPast,
    note,
    canAdd: plan.dates.length > 0,
    send: {
      workoutId: builtin && mine ? mine.id : chosen.id,
      builtin: builtin && !mine,
      dates: plan.dates.map(isoOf),
      repeatDays: choice.repeat ? days : [],
      done: logPast ? { exercises: chosen.kind === 'ride' ? [] : chosen.exercises } : null,
    },
    offers: schedDate && !logPast ? lastOffers(lifts, model.entries, model.setLog, todayIso) : [],
    doneText: (withLast) =>
      (saving ? 'Saved to your workouts. ' : '') +
      (logPast ? 'Logged as done: ' : 'On the calendar: ') +
      firstWhen +
      (repeatText ? ', then ' + repeatText : '') +
      (withLast ? ', starting from your last numbers ✨' : '.'),
    firstIso: first ? isoOf(first) : '',
  };
}
