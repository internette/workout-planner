// The Calendar's Day view for one day, worked out from the plan (docs/specs/calendar.md, Day view, rules 1–8): the
// day's quest, and a card for each workout on it with how it stands, its exercises and its main button. Shared rules:
// the phone app draws its Day view from these. No screen code here.

import { exLine, idOf, minText, plural, questSeed, toMinutes } from '../helpers';
import { programPlace } from '../programs';
import { doneLine } from '../session/setLog';
import type { Entry, Exercise, Model } from '../types';
import type { DayStatus } from './header';
import { isDone } from '../streak/now';
import { shieldsFromPlan } from '../streak/shields';

export interface DayExercise {
  name: string;
  /** "3 × 8 · 40 lb", and with sets logged, what they were: "· did 40 × 8, 35 × 8". */
  detail: string;
  done: boolean;
}

export interface DayCard {
  id: string;
  name: string;
  /** Open with its exercises and buttons; folded to a row otherwise (rule 4). */
  open: boolean;
  dot: DayStatus;
  /** How it stands, in words on a folded row: "Done", "Under way", "Partly done", "Not done", or nothing for one still to come. */
  status: string;
  /** "Lifting", "Warm-up · Stretching": what kind of workout it is. */
  typeLabel: string;
  /** Put there by a program: its name, shown above the session's when it isn't under the program's heading. */
  programName: string;
  /** The line under its name: "5 exercises · ~45 min", "2 of 5 done · ~45 min", "Completed · 48 min". Open and not
   * started, only its time. */
  meta: string;
  isRide: boolean;
  /** A ride still to do: its figures, "14 mi · 1 h · 600 ft climb". */
  ridePlan: string;
  /** The bar, once something's ticked: how many of how many. */
  progress: { done: number; total: number; pct: number } | null;
  /** Its exercises, to do first and done after once it's under way. */
  exercises: DayExercise[];
  /** Folded to three when that hides two or more (rule 8): how many "+ N more" hides. */
  hiddenCount: number;
  /** The main button (rule 6), and Start over under it when there is one. */
  button: 'Start workout' | 'Start ride' | 'Start run' | 'Open workout' | 'Open ride' | 'Open run' | 'Keep going' | 'Write about it' | 'View Chronicle entry';
  startOver: boolean;
  /** "Do it today instead" under the button (rule 7). */
  doToday: boolean;
}

export interface DayGroup {
  /** The program's name, with where the day falls in it, or none for one-off workouts (rule 5). */
  program: string;
  place: string;
  programId: string | null;
  cards: DayCard[];
}

export interface DayQuest {
  eyebrow: string;
  title: string;
  note: string;
  cleared: boolean;
}

export interface DayView {
  quest: DayQuest | null;
  groups: DayGroup[];
  /** A rest day: nothing on it. */
  rest: boolean;
}

const rideWord = (av: Entry) => (av.ride && av.ride.run ? 'run' : 'ride');

/** How a session stands, in the words a folded row shows (rule 4): started is "Under way" today and "Partly done" once
 * its day has gone by. `past`: its day has gone by. */
export const dayStatusWord = (dot: DayStatus, past = false) =>
  dot === 'done' ? 'Done' : dot === 'partly' ? (past ? 'Partly done' : 'Under way') : dot === 'missed' || dot === 'shielded' ? 'Not done' : '';

/** What kind of workout a session is: "Lifting", "Warm-up · Stretching". */
export const typeLabelOf = (x: { warmup?: boolean; stretch?: boolean; yoga?: boolean; ride?: { run?: boolean } | null }) =>
  (x.warmup ? 'Warm-up · ' : '') + (x.ride ? (x.ride.run ? 'Run/Walk' : 'Cycling') : x.stretch ? 'Stretching' : x.yoga ? 'Yoga' : 'Lifting');

/**
 * The Day view of `dayIso`, as of `todayIso`. `tapped`: the card tapped open last on this day, if any (rule 4). A
 * session's live clock isn't known here, so one counts as under way once something on it is ticked.
 */
export function dayView(model: Model, dayIso: string, todayIso: string, tapped: string | null = null): DayView {
  const [y, m, d] = dayIso.split('-').map(Number);
  const thisYear = Number(todayIso.slice(0, 4));
  const past = dayIso < todayIso;
  const future = dayIso > todayIso;
  const onDay = model.entries.filter((e) => e.iso === dayIso).map((e) => e.av);

  const progressOf = (av: Entry) => {
    const id = idOf(av);
    const list: Exercise[] = model.EXV[av.exKey] || [];
    const doneNames = model.done[id] || [];
    const doneN = list.filter((e) => doneNames.includes(e.name)).length;
    const actual = av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0;
    const complete = av.ride ? !!model.rideDone[id] : (list.length > 0 && doneN === list.length) || actual > 0;
    return { id, list, doneNames, doneN, actual, complete };
  };
  const progress = onDay.map(progressOf);
  const openId =
    onDay.length === 1
      ? progress[0].id
      : tapped && progress.some((p) => p.id === tapped)
        ? tapped
        : (progress.find((p) => p.doneN > 0 && !p.complete) || progress.find((p) => !p.complete) || { id: null }).id;

  const cards = onDay.map((av, i): DayCard => {
    const { id, list, doneNames, doneN, actual, complete } = progress[i];
    const logged = !!model.DIARY[id];
    const started = doneN > 0;
    const open = id === openId;
    const dot: DayStatus = complete ? 'done' : started ? 'partly' : past ? 'missed' : 'planned';
    const doneTime = actual ? minText(actual) : av.ride ? av.time : plural(list.length, 'exercise');
    const dist = av.ride ? (complete && av.actual && av.actual.dist ? av.actual.dist : av.ride.dist) : '';
    const meta = complete
      ? 'Completed · ' + (av.ride && dist ? dist + ' mi · ' : '') + doneTime
      : av.ride
        ? [av.ride.dist ? av.ride.dist + ' mi' : '', av.time, av.ride.elev ? av.ride.elev + ' ft' : ''].filter(Boolean).join(' · ')
        : started
          ? doneN + ' of ' + list.length + ' done · ' + av.time
          : plural(list.length, 'exercise') + ' · ' + av.time;
    // Under way, the ones still to do come first and the done ones drop to the bottom, so the next is on top.
    const left = list.filter((e) => !doneNames.includes(e.name));
    const ordered = started && !complete ? [...left, ...list.filter((e) => doneNames.includes(e.name))] : list;
    const logs = model.setLog[id] || {};
    const exercises = ordered.map((e) => ({
      name: e.name,
      detail: [exLine(e), doneLine(logs[e.name])].filter(Boolean).join(' · '),
      done: doneNames.includes(e.name),
    }));
    const ride = !!av.ride;
    return {
      id,
      name: av.name,
      open,
      dot,
      status: dayStatusWord(dot, past),
      typeLabel: typeLabelOf(av),
      programName: av.program ? av.program.name : '',
      meta: open && !ride && !complete && !started ? av.time : meta,
      isRide: ride,
      ridePlan:
        ride && !complete
          ? [av.ride!.dist ? av.ride!.dist + ' mi' : '', av.time, av.ride!.elev ? av.ride!.elev + ' ft climb' : ''].filter(Boolean).join(' · ')
          : '',
      progress: !ride && started ? { done: doneN, total: list.length, pct: list.length ? Math.round((doneN / list.length) * 100) : 0 } : null,
      exercises: ride ? [] : exercises,
      hiddenCount: !ride && exercises.length > 4 ? exercises.length - 3 : 0,
      button: logged
        ? 'View Chronicle entry'
        : complete
          ? 'Write about it'
          : started && !past && !future
            ? 'Keep going'
            : past || future
              ? ride ? (rideWord(av) === 'run' ? 'Open run' : 'Open ride') : 'Open workout'
              : ride ? (rideWord(av) === 'run' ? 'Start run' : 'Start ride') : 'Start workout',
      startOver: !logged && !complete && !past && !future && started,
      doToday: !logged && !complete && (future || (past && !started)),
    };
  });

  // A program's sessions sit together under its name, in the order they come; one-offs after.
  const groups: DayGroup[] = [];
  onDay.forEach((av, i) => {
    const program = av.program ? av.program.name : '';
    let g = groups.find((x) => x.program === program);
    if (!g) {
      g = { program, place: av.program ? programPlace(av.program) : '', programId: av.program ? av.program.programId : null, cards: [] };
      groups.push(g);
    }
    g.cards.push(cards[i]);
  });
  groups.sort((a, b) => (a.program ? 0 : 1) - (b.program ? 0 : 1));

  // The quest: the day's, picked by the date, or the program's finale on its last session day. Cleared once every
  // workout on the day is done (rule 2).
  const mi = (y - thisYear) * 12 + (m - 1);
  const cleared = onDay.length > 0 && progress.every((p) => p.complete);
  const finaleOf = onDay.find(
    (a) => a.program && a.program.week === a.program.weeks && !model.entries.some((x) => x.av.program?.runId === a.program!.runId && x.iso > dayIso),
  );
  const finale = finaleOf ? finaleOf.program!.name : '';
  const finaleMany = !!finale && onDay.filter((a) => a.program?.name === finale).length > 1;
  const seed = questSeed(d, mi);
  const quest: DayQuest | null = onDay.length
    ? {
        eyebrow: cleared ? (finale ? 'Finale cleared' : 'Quest cleared') : finale ? 'Finale' : dayIso === todayIso ? "Today's quest" : 'Quest',
        title: finale ? 'Bring it home' : seed.title,
        note: finale
          ? cleared
            ? '“' + finale + '” is complete. Every session of it is in you now.'
            : finaleMany
              ? 'The last sessions of “' + finale + '”. Finish them and the program is complete.'
              : 'The last session of “' + finale + '”. Finish it and the program is complete.'
          : cleared
            ? seed.done
            : seed.note,
        cleared,
      }
    : null;

  return { quest, groups, rest: onDay.length === 0 };
}

/** The week strip's seven days, Sunday first, for the week holding `dayIso`: each day's number, whether it's the one
 * picked or today, and how the day stands (done once every workout is, missed once past with one not done). */
export function weekStrip(model: Model, dayIso: string, todayIso: string) {
  const [y, m, d] = dayIso.split('-').map(Number);
  const at = new Date(y, m - 1, d);
  const iso = (x: Date) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  // A missed day the week's streak shield covers shows a shield, not a miss (calendar spec, rule 20).
  const num = (s: string) => Math.round(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) / 864e5);
  const shields = shieldsFromPlan(model, Number(todayIso.slice(0, 4)), num(todayIso), (av) => isDone(model, av));
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(y, m - 1, d - at.getDay() + i);
    const dIso = iso(day);
    const cards = dayView(model, dIso, todayIso).groups.flatMap((g) => g.cards);
    const status: DayStatus = !cards.length
      ? 'rest'
      : cards.every((c) => c.dot === 'done')
        ? 'done'
        : dIso < todayIso
          ? cards.some((c) => c.dot === 'done' || c.dot === 'partly')
            ? 'partly'
            : shields.has(num(dIso))
              ? 'shielded'
              : 'missed'
          : 'planned';
    return { iso: dIso, date: day.getDate(), weekday: day.getDay(), picked: dIso === dayIso, today: dIso === todayIso, status };
  });
}
