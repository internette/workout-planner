// A program as the Spellbook shows it, own or built-in, and its page to read (programs spec, rules 1, 5, 7–9), shared by
// the web app and the phone. Starting, moving, pushing back, ending, copying and sharing stay with each app.
import { DOW3, DOWFULL, EQUIPMENT } from '../constants';
import { dayAbbr, fromIso, minText, monDay, plural } from '../helpers';
import { kitChip, kitOfAll } from '../equipment';
import { blockDays, blockSessions, runPlace } from '../programs';
import { splitSide } from '../sides';
import type { BuiltinProgram, BuiltinWorkout, Exercise, Model, Program, ProgramRun } from '../types';

export const BUILTIN = 'builtin:';


/**
 * A workout's main lifts and their weights, to tell one week's from the next: "Bench Press 100 lb · Barbell Row 90 lb".
 * One with no weights says how many exercises it has.
 */
export const liftsLine = (list: Exercise[]) => {
  const lifts = Array.from(new Map(list.filter((e) => /\d/.test(e.weight)).map((e) => [splitSide(e.name).base, e.weight])));
  return lifts.length
    ? lifts.slice(0, 2).map(([name, weight]) => name + ' ' + weight).join(' · ') + (lifts.length > 2 ? ' · +' + (lifts.length - 2) : '')
    : plural(list.length, 'exercise');
};


// The shape every program is shown in, own or built-in: blocks with their workouts (and those workouts' weekdays).
export type Shown = {
  id: string;
  builtin: boolean;
  name: string;
  notes: string;
  weeks: number;
  blocks: {
    id: string;
    name: string;
    weeks: number;
    byWeek: boolean;
    workouts: {
      id: string;
      name: string;
      icon: string | null;
      iconColor: string | null;
      days: number[];
      week: number | null;
      minutes: number;
      count: number;
      ride: boolean;
      lifts: string;
      kit: { need: string[]; complete: boolean };
    }[];
  }[];
};

export function shownOwn(p: Program): Shown {
  return {
    id: p.id,
    builtin: false,
    name: p.name,
    notes: p.notes,
    weeks: p.weeks,
    blocks: p.blocks.map((b) => ({
      id: b.id,
      name: b.name,
      weeks: b.weeks,
      byWeek: b.byWeek,
      workouts: b.workouts.map((w) => ({
        id: w.id,
        name: w.name,
        icon: w.icon,
        iconColor: w.iconColor,
        days: w.days,
        week: w.week,
        minutes: w.minutes,
        count: w.list.length,
        ride: w.kind === 'ride',
        lifts: liftsLine(w.list),
        kit: kitOfAll(w.list),
      })),
    })),
  };
}

export function shownBuiltin(p: BuiltinProgram, catalog: BuiltinWorkout[]): Shown {
  return {
    id: BUILTIN + p.id,
    builtin: true,
    name: p.name,
    notes: p.notes,
    weeks: p.weeks,
    blocks: p.blocks.map((b, bi) => ({
      id: BUILTIN + p.id + ':' + bi,
      name: b.name,
      weeks: b.weeks,
      byWeek: false,
      workouts: Array.from(new Set(b.days.flat()))
        .map((n) => catalog.find((w) => w.name === n))
        .filter((w): w is BuiltinWorkout => !!w)
        .map((w) => ({
          id: w.id,
          name: w.name,
          icon: w.icon,
          iconColor: null,
          days: b.days.flatMap((list, d) => (list.includes(w.name) ? [d] : [])),
          week: null,
          minutes: w.minutes,
          count: w.list.length,
          ride: false,
          lifts: liftsLine(w.list),
          kit: kitOfAll(w.list),
        })),
    })),
  };
}

export const daysAWeek = (p: Shown) => Math.max(0, ...p.blocks.map((b) => blockDays(b)));
export const metaOf = (p: Shown) =>
  [plural(p.weeks, 'week'), p.blocks.length > 1 ? plural(p.blocks.length, 'block') : '', plural(daysAWeek(p), 'day') + ' a week']
    .filter(Boolean)
    .join(' · ');
export const equipmentOf = (p: Shown) => {
  const kits = p.blocks.flatMap((b) => b.workouts.map((w) => w.kit));
  return { need: EQUIPMENT.filter((x) => kits.some((k) => k.need.includes(x))), complete: kits.every((k) => k.complete) };
};
export const blockLabel = (b: { name: string }, i: number) => b.name || 'Block ' + (i + 1);


/** "Mon", "Mon, Wed, Fri". */
const dayList = (days: number[]) => days.map((d) => dayAbbr(d)).join(', ');

export interface ProgramPageWorkout {
  id: string;
  name: string;
  icon: string;
  iconColor: string | null;
  meta: string;
  /** Whether it opens as a built-in workout's page (a built-in program) or the person's own workout. */
  builtin: boolean;
}

export interface ProgramPage {
  id: string;
  name: string;
  builtin: boolean;
  eyebrow: string;
  notes: string;
  chips: string[];
  equipment: string | null;
  editLabel: string;
  progress: { pct: number; figure: string; valueText: string } | null;
  runs: { key: string; label: string; dates: string; canPush: boolean }[];
  blocks: {
    key: string;
    name: string;
    range: string;
    summary: string;
    strip: { day: string; letter: string; icon: string | null; iconColor: string | null; label: string }[];
    weeks: { key: number; label: string; workouts: ProgramPageWorkout[] }[];
    empty: boolean;
  }[];
}

/** A program's page, to read: the person's own ("<uuid>") or a built-in one ("builtin:<id>"). Null when it's gone. */
export function programPage(model: Model, id: string, todayIso: string): ProgramPage | null {
  const catalog = model.builtinWorkouts || [];
  const own = (model.programs || []).find((p) => p.id === id) || null;
  const bp = id.startsWith(BUILTIN) ? (model.builtinPrograms || []).find((p) => BUILTIN + p.id === id) || null : null;
  const shown = own ? shownOwn(own) : bp ? shownBuiltin(bp, catalog) : null;
  if (!shown) return null;
  const live = (r: ProgramRun) => !r.ended && r.end >= todayIso;
  const runs = own ? (model.programRuns || []).filter((r) => r.programId === own.id && live(r)) : [];
  const where = (p: Program, r: ProgramRun) => {
    if (r.start > todayIso) return 'Starts ' + monDay(fromIso(r.start));
    const at = runPlace(p.blocks, r.start, r.startBlock, todayIso, r.pushes);
    if (!at) return '';
    return (p.blocks.length > 1 ? blockLabel(p.blocks[at.block], at.block) + ' · ' : '') + 'week ' + at.week + ' of ' + at.weeks;
  };
  const first = [...runs].sort((a, c) => (a.start < c.start ? -1 : 1))[0];
  const progress = (() => {
    if (!own || !first) return null;
    const total = own.blocks.slice(first.startBlock).reduce((n, b) => n + blockSessions(b), 0);
    const done = model.entries.filter((e) => e.av.program?.runId === first.id && e.av.s === 'c').length;
    return { pct: total ? Math.round((done / total) * 100) : 0, figure: done + '/' + total, valueText: done + ' of ' + total + ' sessions done' };
  })();
  return {
    id: shown.id,
    name: shown.name,
    builtin: shown.builtin,
    eyebrow: shown.builtin ? 'Built-in program' : 'Program',
    notes: shown.notes,
    chips: [plural(shown.weeks, 'week'), plural(daysAWeek(shown), 'day') + ' a week'],
    equipment: kitChip(equipmentOf(shown)),
    editLabel: shown.builtin ? 'Copy to my programs' : 'Edit',
    progress,
    runs: runs.map((r) => ({
      key: r.id,
      label: 'Running · ' + where(own!, r),
      dates: monDay(fromIso(r.start)) + ' – ' + monDay(fromIso(r.end)),
      canPush: r.start <= todayIso,
    })),
    blocks: shown.blocks.map((b, i) => {
      const before = shown.blocks.slice(0, i).reduce((s, x) => s + x.weeks, 0);
      const row = (w: Shown['blocks'][number]['workouts'][number]): ProgramPageWorkout => ({
        id: w.id,
        name: w.name,
        icon: w.icon || 'h',
        iconColor: w.iconColor,
        meta: [dayList(w.days), ...(w.ride ? [] : b.byWeek ? w.lifts.split(' · ') : [plural(w.count, 'exercise')]), '~' + minText(w.minutes)]
          .filter(Boolean)
          .join(' · '),
        builtin: shown.builtin,
      });
      return {
        key: b.id,
        name: blockLabel(b, i),
        range: b.weeks === 1 ? 'Week ' + (before + 1) : 'Weeks ' + (before + 1) + '–' + (before + b.weeks),
        summary: b.byWeek
          ? plural(new Set(b.workouts.map((w) => w.name)).size, 'workout') + ', week by week'
          : plural(b.workouts.length, 'workout') + ', ' + plural(blockDays(b), 'day') + ' a week',
        strip: Array.from({ length: 7 }, (_, d) => {
          const w = b.workouts.find((x) => x.days.includes(d));
          return {
            day: DOWFULL[d],
            letter: DOW3[d].charAt(0),
            icon: w ? w.icon || 'h' : null,
            iconColor: w ? w.iconColor : null,
            label: w ? b.workouts.filter((x) => x.days.includes(d)).map((x) => x.name).join(', ') : 'Rest',
          };
        }),
        weeks: b.byWeek
          ? Array.from({ length: b.weeks }, (_, k) => ({ key: k + 1, label: 'Week ' + (before + k + 1), workouts: b.workouts.filter((w) => w.week === k + 1).map(row) }))
          : [{ key: 0, label: '', workouts: b.workouts.map(row) }],
        empty: b.workouts.length === 0,
      };
    }),
  };
}
