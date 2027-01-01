// The look-over page for a program (coach spec, rule 31; assistant-plans spec, rules 45–48): its shape, each block
// with its weeks and weekdays, and each workout's exercises. Shared by the web's look-over and the phone's, so a
// program from Claude reads the same on both.

import { plural } from '../helpers';
import type { ProgramDraft } from '../programDraft';
import { forWorkout } from '../sides';
import type { Exercise } from '../types';
import type { DraftExercise } from '../programDraft';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** One exercise as a workout holds it ("3 × 10", "30 lb", "60 sec"); one done a side at a time goes in twice. */
export function draftExercises(e: DraftExercise, addLb = 0): Exercise[] {
  const weight = e.weight_lb != null ? `${e.weight_lb + addLb} lb` : e.equipment.length ? '—' : 'body';
  const sets = e.hold_seconds != null ? `${e.sets} × ${e.hold_seconds} sec` : `${e.sets} × ${e.reps ?? 1}`;
  const one: Exercise = { name: e.name, sets, weight, rest: `${e.rest_seconds} sec`, i: 'h', areas: e.areas, equipment: e.equipment };
  return forWorkout(one, e.each_side);
}

/** For the look-over: training days a week (the busiest block) and about how long a training day is. */
export function draftShape(draft: ProgramDraft) {
  const byName = new Map(draft.workouts.map((w) => [w.name, w]));
  const trainingDays = (b: ProgramDraft['blocks'][number]) => b.days.filter((d) => d.workouts.some((n) => !byName.get(n)?.cross));
  const days = Math.max(0, ...draft.blocks.map((b) => trainingDays(b).length));
  const lengths = draft.blocks.flatMap((b) =>
    trainingDays(b).map((d) => d.workouts.reduce((s, n) => s + (byName.get(n)?.cross ? 0 : byName.get(n)?.minutes ?? 0), 0)),
  );
  const minutes = lengths.length ? Math.round(lengths.reduce((s, m) => s + m, 0) / lengths.length / 5) * 5 : 0;
  return { weeks: draft.blocks.reduce((s, b) => s + b.weeks, 0), days, minutes };
}

/** The program card's line: "Ski Season Strong · 6 weeks, 3 days a week". */
export const programLine = (p: ProgramDraft) => {
  const shape = draftShape(p);
  return `${p.name} · ${plural(shape.weeks, 'week')}, ${shape.days} ${shape.days === 1 ? 'day' : 'days'} a week`;
};

export interface LookBlock {
  /** "Build · weeks 1–3" */
  title: string;
  /** "Week by week" or "Same every week" */
  kind: string;
  /** "Weights go up 5 lb every week.", or empty. */
  climb: string;
  /** Sunday to Saturday: the letter, what a screen reader says ("Monday: Upper A"), and whether it's a training day. */
  days: { letter: string; label: string; on: boolean }[];
  workouts: {
    key: string;
    name: string;
    /** " · Mon, Thu · 45 min · warm-up" */
    line: string;
    /** Cross training: "Yours: it goes on the calendar on these days."; else empty, with the exercises. */
    note: string;
    exercises: { name: string; sets: string; isNew: boolean }[];
  }[];
}

/** The look-over page: "6 weeks · 3 days a week · about 50 min" and each block. */
export function lookOver(d: ProgramDraft): { shape: string; blocks: LookBlock[] } {
  const shape = draftShape(d);
  const byName = new Map(d.workouts.map((x) => [x.name, x]));
  const blocks = d.blocks.map((blk, bi): LookBlock => {
    const startWeek = d.blocks.slice(0, bi).reduce((s, x) => s + x.weeks, 1);
    const endWeek = startWeek + blk.weeks - 1;
    const onDay = (day: number) => (blk.days.find((x) => x.day === day)?.workouts ?? []).filter((n) => byName.has(n));
    const names = Array.from(new Set(blk.days.flatMap((x) => x.workouts))).filter((n) => byName.has(n));
    return {
      title: `${blk.name} · ${startWeek === endWeek ? 'week ' + startWeek : 'weeks ' + startWeek + '–' + endWeek}`,
      kind: blk.by_week ? 'Week by week' : 'Same every week',
      climb: blk.by_week && blk.climb_lb ? `Weights go up ${blk.climb_lb} lb ${blk.climb_every > 1 ? 'every ' + blk.climb_every + ' weeks' : 'every week'}.` : '',
      days: DAY.map((name, day) => {
        const ws = onDay(day);
        return { letter: LETTER[day], label: name + ': ' + (ws.length ? ws.join(', ') : 'rest'), on: ws.length > 0 };
      }),
      workouts: names.map((n) => {
        const wk = byName.get(n)!;
        const days = blk.days.filter((x) => x.workouts.includes(n)).map((x) => DAY[x.day].slice(0, 3)).join(', ');
        return {
          key: bi + ':' + n,
          name: wk.name,
          line: ' · ' + days + ' · ' + wk.minutes + ' min' + (wk.warmup ? ' · warm-up' : wk.stretch ? ' · stretch' : ''),
          note: wk.cross ? 'Yours: it goes on the calendar on these days.' : '',
          exercises: wk.cross
            ? []
            : wk.exercises.map((e) => {
                const shown = draftExercises({ ...e, each_side: false })[0];
                return { name: e.name + (e.each_side ? ' (each side)' : ''), sets: shown.sets + (shown.weight.endsWith('lb') ? ' · ' + shown.weight : ''), isNew: e.new };
              }),
        };
      }),
    };
  });
  return { shape: `${shape.weeks} weeks · ${shape.days} days a week · about ${shape.minutes} min`, blocks };
}

/** After keeping: "“Ski Season Strong” is in your programs." */
export const keptNotice = (p: ProgramDraft) => '“' + p.name + '” is in your programs.';
