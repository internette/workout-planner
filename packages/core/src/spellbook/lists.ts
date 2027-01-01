// The Spellbook's lists (docs/specs/spellbook.md, rules 1–6): Workouts, Exercises and Programs, narrowed by search,
// kind, target areas and equipment, with how many are showing. Shared rules: the phone draws its Spellbook from these,
// as the web's spellbook model does. No screen code here.

import { TARGET_AREAS } from '../constants';
import { exLine, plural } from '../helpers';
import { oneSided } from '../sides';
import { blockDays, blockSessions, runPlace } from '../programs';
import { emptyListText, exerciseMatches, workoutMatches, type SpellbookFilter } from './filter';
import type { BuiltinWorkout, Exercise, Model, WorkoutSummary } from '../types';

export type SpellbookView = 'workouts' | 'exercises' | 'programs';

export interface WorkoutCard {
  id: string;
  name: string;
  /** "Lifting", "Warm-up · Stretching", "Cycling". */
  typeLabel: string;
  meta: string;
  icon: string;
  iconColor: string | null;
  ride: boolean;
  run: boolean;
  builtin: boolean;
}
export interface ExerciseCard {
  id: string;
  name: string;
  detail: string;
  icon: string;
}
export interface ProgramCard {
  id: string;
  name: string;
  meta: string;
  builtin: boolean;
  /** Running: where it is, and how many sessions are done. */
  place?: string;
  pct?: number;
  figure?: string;
}
type Group<T> = { label: string; count: string; items: T[] };

export interface SpellbookLists {
  views: { value: SpellbookView; label: string }[];
  view: SpellbookView;
  /** Beside the title: "42 workouts", or while narrowing, "3 of 42 workouts". */
  count: string;
  kindOptions: { value: string; label: string }[];
  kind: string;
  workouts: Group<WorkoutCard>[];
  exercises: Group<ExerciseCard>[];
  programs: { running: ProgramCard[]; mine: ProgramCard[]; builtin: ProgramCard[] };
  /** Nothing saved at all in this view. */
  none: boolean;
  /** What it says when nothing matches, or '' when something does. */
  noMatch: string;
  /** The filter sheet's button: "Show 3 workouts", or "Nothing matches". */
  showLabel: string;
  /** Read out when a search or filter changes what's listed. */
  results: string;
  /** The filters on, as chips: what each says, and what to take off. */
  active: { label: string; remove: { kind?: true; area?: string; equipment?: true } }[];
}

const typeLabelOf = (x: { warmup?: boolean; stretch?: boolean; yoga?: boolean; ride?: { run?: boolean } | null }) =>
  (x.warmup ? 'Warm-up · ' : '') + (x.ride ? (x.ride.run ? 'Run/Walk' : 'Cycling') : x.stretch ? 'Stretching' : x.yoga ? 'Yoga' : 'Lifting');

export function spellbookLists(model: Model, wanted: SpellbookView, filter: SpellbookFilter, typed: string, todayIso: string): SpellbookLists {
  const programsReady = !!model.programsReady;
  const view: SpellbookView = wanted === 'programs' && !programsReady ? 'exercises' : wanted;
  const filtering = !!filter.q || filter.areas.length > 0 || filter.equipment.length > 0;
  const workouts = model.workouts;
  const builtinWorkouts = model.builtinWorkouts || [];
  const all = [...workouts, ...builtinWorkouts];
  const kindOptions = [
    { value: 'all', label: 'All' },
    { value: 'main', label: 'Workouts' },
    ...(all.some((w) => w.warmup) ? [{ value: 'warmups', label: 'Warm\u2011ups' }] : []),
    ...(all.some((w) => w.stretch) ? [{ value: 'stretches', label: 'Stretches' }] : []),
    ...(all.some((w) => w.yoga) ? [{ value: 'yoga', label: 'Yoga' }] : []),
  ];
  const kind = kindOptions.some((o) => o.value === filter.kind) ? filter.kind : 'all';
  const f: SpellbookFilter = { ...filter, kind };
  const workoutFiltering = filtering || kind !== 'all';

  // Workouts: their own, then the built-in ones by group.
  const listOf = (w: WorkoutSummary | BuiltinWorkout) => ('builtin' in w && w.builtin ? (w as BuiltinWorkout).list : model.EX[w.name] || []);
  const hits = workouts.filter((w) => workoutMatches(f, w, listOf(w)));
  const builtinHits = builtinWorkouts.filter((w) => workoutMatches(f, w, listOf(w)));
  const mineOf = (w: { name: string }) => workouts.some((x) => x.name.trim().toLowerCase() === w.name.trim().toLowerCase());
  const card = (w: WorkoutSummary | BuiltinWorkout): WorkoutCard => ({
    id: w.id,
    name: w.name,
    typeLabel: typeLabelOf({ warmup: w.warmup, stretch: w.stretch, yoga: w.yoga, ride: w.kind === 'ride' ? w.ride || {} : null }),
    meta:
      w.kind === 'ride'
        ? [w.ride?.run ? 'Run/Walk' : 'Ride', w.ride && w.ride.dist ? w.ride.dist + ' mi' : '', w.ride && w.ride.zone, w.time].filter(Boolean).join(' · ')
        : plural(w.exercises.length, 'exercise') + ' · ' + w.time,
    icon: w.icon || (w.kind === 'ride' ? (w.ride?.run ? 'run' : 'bike') : 'h'),
    iconColor: w.iconColor || null,
    ride: w.kind === 'ride',
    run: !!(w.kind === 'ride' && w.ride?.run),
    builtin: 'builtin' in w && !!w.builtin,
  });
  const workoutGroups: Group<WorkoutCard>[] = [];
  if (hits.length) workoutGroups.push({ label: builtinWorkouts.length ? 'Your workouts' : '', count: builtinWorkouts.length ? plural(hits.length, 'workout') : '', items: hits.map(card) });
  builtinHits.forEach((w) => {
    const label = 'Built-in · ' + w.category;
    let g = workoutGroups.find((x) => x.label === label);
    if (!g) workoutGroups.push((g = { label, count: '', items: [] }));
    const c = card(w);
    if (mineOf(w)) c.meta += ' · In your workouts';
    g.items.push(c);
  });
  workoutGroups.forEach((g) => {
    if (g.label && !g.count) g.count = plural(g.items.length, 'workout');
  });

  // Exercises: by the workout they're in, their own, then the built-in catalog by main target area.
  const exRow = (e: Exercise): ExerciseCard => ({ id: e.id || e.name, name: e.name, detail: oneSided(e.name) ? 'Each side' + (exLine(e) ? ' · ' + exLine(e) : '') : exLine(e), icon: e.i });
  const exerciseGroups: Group<ExerciseCard>[] = [];
  const push = (label: string, list: Exercise[]) => {
    const hit = list.filter((e) => exerciseMatches(f, e)).map(exRow);
    if (hit.length) exerciseGroups.push({ label, count: plural(hit.length, 'exercise'), items: hit });
  };
  Object.keys(model.EX).forEach((w) => push(w, model.EX[w] || []));
  push('Your own exercises', model.library);
  TARGET_AREAS.forEach((area) => push('Built-in · ' + area, model.builtins.filter((e) => (e.areas || [])[0] === area)));
  const exerciseTotal = Object.keys(model.EX).reduce((n, k) => n + (model.EX[k] || []).length, 0) + model.library.length + model.builtins.length;
  const exerciseShown = exerciseGroups.reduce((n, g) => n + g.items.length, 0);

  // Programs: running ones first, then their own, then the built-in ones, searched by name and their workouts' names.
  const q = filter.q;
  const own = model.programs || [];
  const builtinProgs = model.builtinPrograms || [];
  const live = (r: { ended: boolean; end: string }) => !r.ended && r.end >= todayIso;
  const runsOf = (id: string) => (model.programRuns || []).filter((r) => r.programId === id);
  const ownHit = (p: (typeof own)[number]) => !q || p.name.toLowerCase().includes(q) || p.blocks.some((b) => b.workouts.some((w) => w.name.toLowerCase().includes(q)));
  const builtinHit = (p: (typeof builtinProgs)[number]) => !q || p.name.toLowerCase().includes(q) || p.blocks.some((b) => b.days.flat().some((n) => n.toLowerCase().includes(q)));
  const metaOf = (weeks: number, blocks: number, days: number) => [plural(weeks, 'week'), blocks > 1 ? plural(blocks, 'block') : '', plural(days, 'day') + ' a week'].filter(Boolean).join(' · ');
  const running: ProgramCard[] = own.flatMap((p) =>
    runsOf(p.id)
      .filter(live)
      .filter(() => ownHit(p))
      .map((r) => {
        const total = p.blocks.slice(r.startBlock).reduce((n, b) => n + blockSessions(b), 0);
        const done = model.entries.filter((e) => e.av.program?.runId === r.id && e.av.s === 'c').length;
        const at = r.start > todayIso ? null : runPlace(p.blocks, r.start, r.startBlock, todayIso, r.pushes);
        const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const place =
          r.start > todayIso
            ? 'Starts ' + MON[Number(r.start.slice(5, 7)) - 1] + ' ' + Number(r.start.slice(8, 10))
            : at
              ? (p.blocks.length > 1 ? (p.blocks[at.block].name || 'Block ' + (at.block + 1)) + ' · ' : '') + 'week ' + at.week + ' of ' + at.weeks
              : '';
        return { id: p.id, name: p.name, meta: '', builtin: false, place, pct: total ? Math.round((done / total) * 100) : 0, figure: done + '/' + total };
      }),
  );
  const mine = own
    .filter((p) => !runsOf(p.id).some(live))
    .filter(ownHit)
    .map((p) => ({ id: p.id, name: p.name, meta: metaOf(p.weeks, p.blocks.length, Math.max(0, ...p.blocks.map(blockDays))), builtin: false }));
  const builtin = builtinProgs.filter(builtinHit).map((p) => ({
    id: 'builtin:' + p.id,
    name: p.name,
    meta: metaOf(p.weeks, p.blocks.length, Math.max(0, ...p.blocks.map((b) => b.days.filter((d) => d.length).length))),
    builtin: true,
  }));
  const programTotal = own.length + builtinProgs.length;

  const shownWorkouts = hits.length + builtinHits.length;
  const thing = kind === 'warmups' ? 'warm-ups' : kind === 'stretches' ? 'stretches' : kind === 'yoga' ? 'yoga flows' : 'workouts';
  const byView = {
    workouts: {
      count: (workoutFiltering ? shownWorkouts + ' of ' : '') + plural(all.length, 'workout'),
      none: all.length === 0,
      noMatch: all.length > 0 && workoutFiltering && !shownWorkouts ? emptyListText(f, typed, thing) : '',
      showLabel: shownWorkouts ? 'Show ' + plural(shownWorkouts, 'workout') : 'Nothing matches',
      results: !workoutFiltering ? '' : shownWorkouts ? plural(shownWorkouts, 'workout') + ' found.' : 'No workouts match.',
    },
    exercises: {
      count: (filtering ? exerciseShown + ' of ' : '') + plural(exerciseTotal, 'exercise'),
      none: exerciseTotal === 0,
      noMatch: filtering && !exerciseGroups.length ? emptyListText(f, typed, 'exercises') : '',
      showLabel: exerciseShown ? 'Show ' + plural(exerciseShown, 'exercise') : 'Nothing matches',
      results: !filtering ? '' : exerciseShown ? plural(exerciseShown, 'exercise') + ' found.' : 'No exercises match.',
    },
    programs: {
      count: (q ? own.filter(ownHit).length + builtinProgs.filter(builtinHit).length + ' of ' : '') + plural(programTotal, 'program'),
      none: programTotal === 0,
      noMatch: q && programTotal > 0 && !own.some(ownHit) && !builtinProgs.some(builtinHit) ? 'No programs match “' + typed.trim() + '”.' : '',
      showLabel: '',
      results: '',
    },
  }[view];

  return {
    views: [{ value: 'workouts', label: 'Workouts' }, { value: 'exercises', label: 'Exercises' }, ...(programsReady ? [{ value: 'programs' as const, label: 'Programs' }] : [])],
    view,
    ...byView,
    kindOptions,
    kind,
    workouts: workoutGroups,
    exercises: exerciseGroups,
    programs: { running, mine, builtin },
    active: [
      ...(view === 'workouts' && kind !== 'all' ? [{ label: kindOptions.find((o) => o.value === kind)?.label || '', remove: { kind: true as const } }] : []),
      ...TARGET_AREAS.filter((a) => filter.areas.includes(a)).map((a) => ({ label: a, remove: { area: a } })),
      ...(filter.equipment.length ? [{ label: filter.equipment.length <= 2 ? filter.equipment.join(', ') : filter.equipment.length + ' pieces of equipment', remove: { equipment: true as const } }] : []),
    ],
  };
}
