// Export your data (Profile → Settings → Your data): everything kept in the app, as files the person keeps. Built on
// the device from the plan already loaded, so it works offline and needs nothing from the server.
//  - Spreadsheet: a CSV with one row per set of every workout done, for Numbers, Excel or Google Sheets.
//  - Backup: a JSON file with everything, done or planned.
import { idOf, isTimed, splitSetsReps } from '@/frontend/shared/helpers';
import { splitSide } from '@/frontend/shared/sides';
import { planSet } from '@/frontend/features/session/setLog';
import type { DiaryEntry, Entry, Exercise, LoggedSet, Model } from '@/frontend/data/plannerData';

/** What the files are made from: the plan, and the context's view of each session (ticks, sets, removals, renames). */
export type ExportInput = {
  model: Model;
  todayIso: string;
  /** The exercises a session has, its swaps and additions included. */
  exercisesOf: (av: Entry) => Exercise[];
  done: Record<string, string[]>;
  setLog: Record<string, Record<string, LoggedSet[]>>;
  diary: Record<string, DiaryEntry>;
  isDone: (av: Entry) => boolean;
  minutesOf: (av: Entry) => number;
  distanceOf: (av: Entry) => string;
  nameOf: (name: string) => string;
  effortWords: string[];
  bests: Record<string, number>;
};

type Session = { iso: string; av: Entry };

/** The sessions that count as done or started, up to today, newest first. */
export function doneSessions(input: ExportInput): Session[] {
  const { model, todayIso, done, setLog, isDone } = input;
  return model.entries
    .filter((x) => x.iso <= todayIso)
    .filter((x) => {
      const id = idOf(x.av);
      return isDone(x.av) || (done[id] || []).length > 0 || Object.keys(setLog[id] || {}).length > 0;
    })
    .map((x) => ({ iso: x.iso, av: x.av }))
    .sort((a, b) => (a.iso < b.iso ? 1 : a.iso > b.iso ? -1 : 0));
}

const HEAD = ['Date', 'Workout', 'Exercise', 'Side', 'Set', 'Weight (lb)', 'Reps', 'Seconds', 'From', 'Minutes', 'Distance (mi)', 'Effort', 'Mood', 'Notes'];

/** One CSV cell: quoted when it has a comma, quote or line break; a leading = + - @ is kept as text (not a formula). */
const cell = (v: string | number | null | undefined) => {
  let t = v == null ? '' : String(v);
  if (/^[=+\-@]/.test(t) && !/^-?\d/.test(t)) t = "'" + t;
  return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};

/** The spreadsheet: one row per set done, newest workout first. A set logged as it was lifted says "Logged"; an
 * exercise ticked off without its sets logged (by hand, or from before sets were logged) has its planned sets, marked
 * "Planned". A workout with no exercises done (a ride, a run) gets one row, for its time, effort and Chronicle entry. */
export function workoutsCsv(input: ExportInput): string {
  const { done, setLog, diary, minutesOf, distanceOf, nameOf, effortWords, exercisesOf } = input;
  const rows: (string | number | null)[][] = [HEAD];
  doneSessions(input).forEach(({ iso, av }) => {
    const id = idOf(av);
    const d = diary[id];
    const mins = minutesOf(av) || null;
    const tail = [
      mins,
      av.ride ? distanceOf(av) || null : null,
      d && d.rpe ? effortWords[d.rpe - 1] || String(d.rpe) : null,
      d && d.mood ? d.mood : null,
      d && d.note ? d.note : null,
    ];
    const workout = nameOf(av.name);
    const ticked = done[id] || [];
    const logged = setLog[id] || {};
    let any = false;
    if (!av.ride) {
      exercisesOf(av).forEach((e) => {
        const { base, side } = splitSide(e.name);
        const ex = nameOf(base);
        const sets = logged[e.name] || [];
        const timed = isTimed(e.sets);
        if (sets.length) {
          sets.forEach((s, i) => rows.push([iso, workout, ex, side, i + 1, s.w, s.r, null, 'Logged', ...tail]));
          any = true;
        } else if (ticked.includes(e.name)) {
          const p = splitSetsReps(e.sets);
          const plan = planSet(e);
          const n = Math.max(1, parseInt(p.sets, 10) || 1);
          const secs = timed ? parseInt(p.time, 10) || null : null;
          for (let i = 0; i < n; i++) rows.push([iso, workout, ex, side, i + 1, plan.w, timed ? null : plan.r, secs, 'Planned', ...tail]);
          any = true;
        }
      });
    }
    if (!any) rows.push([iso, workout, null, null, null, null, null, null, av.ride ? 'Logged' : null, ...tail]);
  });
  // A byte-order mark, so Excel reads it as UTF-8 (names with accents, "×").
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** The backup: everything the app keeps for this account, readable, with each session's sets. */
export function backupJson(input: ExportInput, exportedAt: Date): string {
  const { model, done, setLog, diary, isDone, minutesOf, distanceOf, nameOf, exercisesOf, bests } = input;
  const sessions = model.entries.map(({ iso, av }) => {
    const id = idOf(av);
    const d = diary[id];
    return {
      id,
      date: iso,
      workout: nameOf(av.name),
      status: isDone(av) ? 'done' : iso <= input.todayIso ? 'not done' : 'planned',
      kind: av.ride ? (av.ride.run ? 'run/walk' : 'ride') : av.yoga ? 'yoga' : av.stretch ? 'stretch' : av.warmup ? 'warm-up' : 'lifting',
      minutes: minutesOf(av) || null,
      distanceMiles: av.ride ? distanceOf(av) || null : null,
      program: av.program ? { name: av.program.name, block: av.program.block, week: av.program.week } : null,
      exercises: av.ride
        ? []
        : exercisesOf(av).map((e) => ({
            name: nameOf(e.name),
            planned: { sets: e.sets, weight: e.weight, rest: e.rest, ...(e.band ? { band: e.band } : {}) },
            done: (done[id] || []).includes(e.name),
            sets: (setLog[id] || {})[e.name] || [],
          })),
      chronicle: d ? { mood: d.mood, effort: d.rpe || null, note: d.note } : null,
    };
  });
  const data = {
    app: 'Moonshot',
    version: 1,
    exportedAt: exportedAt.toISOString(),
    units: { weight: 'lb', distance: 'mi' },
    profile: model.profile,
    personalBests: Object.keys(bests)
      .sort()
      .map((name) => ({ exercise: nameOf(name), pounds: bests[name] })),
    sessions,
    workouts: model.workouts.map((w) => ({ ...w, exercises: (model.EX[w.name] || []).map((e) => ({ ...e })) })),
    programs: model.programs,
    programRuns: model.programRuns.map(({ snapshot, ...run }) => run),
    exercises: model.library,
    moonwalk: { finds: model.found, charms: model.charms },
  };
  return JSON.stringify(data, null, 2);
}

/** "moonshot-workouts-2026-12-10.csv" */
export const exportName = (what: 'workouts' | 'backup', todayIso: string) =>
  'moonshot-' + what + '-' + todayIso + (what === 'workouts' ? '.csv' : '.json');
