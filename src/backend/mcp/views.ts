import { ACHIEVEMENTS } from '@/frontend/features/achievements/catalog';
import { bossName, bossRank } from '@/frontend/features/boss/bosses';
import { doneLine, historyFor, lastTimeLine } from '@/frontend/features/session/setLog';
import { DOWFULL, RANKS } from '@/frontend/shared/constants';
import { exLine, isTimed } from '@/frontend/shared/helpers';
import { runPlace } from '@/frontend/shared/programs';
import { splitSide } from '@/frontend/shared/sides';
import type { Entry, Exercise } from '@/frontend/data/planner/types';
import type { Picture } from './picture';

// What each reading tool answers, written out from the app's own picture of the person's training (picture.ts). Plain
// data the assistant reads: the app's words for statuses and lines, dates as YYYY-MM-DD. docs/specs/assistant-plans.md,
// "What the assistant can read" (rules 13–21).

const DAY = 86_400_000;
const EFFORT = ['Easy', 'Steady', 'Solid', 'Hard', 'All out'];
/** The most days one calendar read covers (rule 14). */
export const MAX_CALENDAR_DAYS = 92;

const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const dayNum = (iso: string) => Math.round(fromIso(iso).getTime() / DAY);
export const isoPlus = (iso: string, n: number) => new Date(fromIso(iso).getTime() + n * DAY).toISOString().slice(0, 10);
export const isIso = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(fromIso(s).getTime());
const key = (n: string) => n.trim().toLowerCase();
const kindOf = (av: { ride?: { run?: boolean }; warmup?: boolean; stretch?: boolean; yoga?: boolean }) =>
  av.ride ? (av.ride.run ? 'run' : 'ride') : av.yoga ? 'yoga' : av.stretch ? 'stretch' : 'lift';

/** One exercise's plan, in the app's words: "3 × 8 · 45 lb · 90 sec rest". */
const planLine = (e: Exercise) => exLine(e, true).replace(/\s+/g, ' ').trim();

function exerciseView(e: Exercise) {
  return {
    name: e.name,
    plan: planLine(e),
    timed: isTimed(e.sets),
    target_areas: e.areas ?? [],
    ...(e.equipment ? { equipment: e.equipment } : {}),
  };
}

/** Where a session falls in its program: "Beginner Lifting 2 · Build, week 2 of 3". */
const programLine = (p: NonNullable<Entry['program']>) => `${p.name} · ${p.block ? p.block + ', week' : 'Week'} ${p.week} of ${p.weeks}`;

// ---- Calendar (rule 14)

export function calendarView(pic: Picture, from: string, to: string) {
  const { model, ctx } = pic;
  const shielded: Set<number> = ctx.shieldedDays;
  const byDay = new Map<string, any[]>();
  for (const x of model.entries) {
    if (x.iso < from || x.iso > to) continue;
    const av = x.av;
    const ticked = new Set(model.done[av.id] || []);
    const logged = model.setLog[av.id] || {};
    const minutes = ctx.actualMinutes(av);
    const session: Record<string, unknown> = {
      name: av.name,
      kind: kindOf(av),
      ...(av.warmup ? { warmup: true } : {}),
      status: ctx.sessionStatus(x.m, x.d, av),
      planned_length: av.time,
      ...(minutes ? { took_minutes: minutes } : {}),
      ...(av.program ? { program: programLine(av.program) } : {}),
      ...(av.notes ? { notes: av.notes } : {}),
    };
    if (av.ride) {
      session.plan = { miles: av.ride.dist || null, climb_ft: av.ride.elev || null, zone: av.ride.zone || null };
      if (av.actual && (av.actual.dist || av.actual.elev)) session.done = { miles: av.actual.dist || null, climb_ft: av.actual.elev || null };
    } else {
      session.exercises = (model.EXV[av.exKey] || []).map((e) => {
        const sets = logged[e.name];
        return {
          name: e.name,
          plan: planLine(e),
          done: ticked.has(e.name),
          ...(sets && sets.length ? { logged: doneLine(sets).replace(/^did /, '') } : {}),
        };
      });
    }
    (byDay.get(x.iso) || byDay.set(x.iso, []).get(x.iso)!).push(session);
  }
  const days = [...byDay.keys()].sort().map((iso) => ({
    date: iso,
    weekday: DOWFULL[fromIso(iso).getUTCDay()],
    ...(shielded.has(dayNum(iso)) ? { shield_used: true } : {}),
    workouts: byDay.get(iso),
  }));
  return { today: pic.todayIso, from, to, days, rest_days_left_out: true };
}

// ---- A workout from the Spellbook (rule 15)

export function workoutView(pic: Picture, name: string) {
  const { model } = pic;
  const own = model.workouts.find((w) => key(w.name) === key(name));
  const builtin = own ? null : model.builtinWorkouts.find((w) => key(w.name) === key(name));
  const w = own || builtin;
  if (!w) {
    const names = [...model.workouts, ...model.builtinWorkouts].map((x) => x.name);
    const close = names.filter((n) => key(n).includes(key(name)) || key(name).includes(key(n))).slice(0, 10);
    return { found: false, name, ...(close.length ? { did_you_mean: close } : {}) };
  }
  const list: Exercise[] = own ? model.EX[own.name] || [] : (builtin as any).list || [];
  return {
    found: true,
    name: w.name,
    builtin: !own,
    kind: kindOf({ ride: w.ride, warmup: w.warmup, stretch: w.stretch, yoga: w.yoga }),
    ...(w.warmup ? { warmup: true } : {}),
    length: w.time,
    target_areas: w.areas,
    ...(w.notes ? { notes: w.notes } : {}),
    ...(w.ride ? { plan: { miles: w.ride.dist || null, climb_ft: w.ride.elev || null, zone: w.ride.zone || null } } : { exercises: list.map(exerciseView) }),
  };
}

// ---- An exercise's history (rule 16)

export function historyView(pic: Picture, name: string) {
  const { model, todayIso } = pic;
  const base = splitSide(name).base;
  const all = historyFor(model.entries, model.setLog, base, todayIso);
  const best = all.reduce<number | null>((m, h) => (h.top != null && (m == null || h.top > m) ? h.top : m), null);
  // Last time, as the live workout says it, by each exact name it was logged under (each side on its own), whatever
  // case the assistant wrote it in.
  const asked = splitSide(name).side;
  const logged = new Set<string>();
  Object.values(model.setLog).forEach((log) =>
    Object.keys(log || {}).forEach((n) => {
      const s = splitSide(n);
      if (key(s.base) === key(base) && (!asked || s.side === asked)) logged.add(n);
    }),
  );
  const lastTime = [...logged].sort().map((n) => {
    const line = lastTimeLine(model.entries, model.setLog, '', n, todayIso);
    const side = splitSide(n).side;
    return line && side ? side + ': ' + line : line;
  }).filter(Boolean);
  return {
    exercise: logged.size ? splitSide([...logged][0]).base : base,
    sessions: all.map((h) => ({ date: h.iso, sets: h.line, ...(h.top != null ? { heaviest_lb: h.top } : {}) })),
    ...(best != null ? { best_lb: best, best_on: all.find((h) => h.top === best)?.iso } : {}),
    ...(lastTime.length ? { last_time: lastTime } : {}),
    ...(all.length ? {} : { note: 'Nothing logged for this exercise yet.' }),
  };
}

// ---- Programs (rule 17)

export function programsView(pic: Picture) {
  const { model, todayIso } = pic;
  const programs = (model.programs || []).map((p) => ({
    name: p.name,
    weeks: p.weeks,
    ...(p.notes ? { notes: p.notes } : {}),
    blocks: p.blocks.map((b, i) => ({
      name: b.name || (p.blocks.length > 1 ? 'Block ' + (i + 1) : ''),
      weeks: b.weeks,
      week_by_week: b.byWeek,
      workouts: b.workouts.map((w) => ({
        name: w.name,
        days: w.days.map((n) => DOWFULL[n]),
        ...(w.week ? { week: w.week } : {}),
      })),
    })),
  }));
  const runs = (model.programRuns || []).map((r) => {
    const sessions = model.entries.filter((e) => e.av.program?.runId === r.id);
    const done = sessions.filter((e) => pic.ctx.isDoneEntry(e.av)).length;
    const running = !r.ended && r.end >= todayIso;
    const prog = r.programId ? model.programs.find((p) => p.id === r.programId) : null;
    const blocks = prog ? prog.blocks : r.snapshot ? r.snapshot.blocks : [];
    const at = running && r.start <= todayIso ? runPlace(blocks as any, r.start, r.startBlock, todayIso, r.pushes) : null;
    // Past its end, a run is complete only when three in four of its sessions were done (programs spec, rule 28).
    const status = running
      ? r.start > todayIso ? 'starts later' : 'running'
      : r.ended ? 'ended early' : sessions.length && done >= sessions.length * 0.75 ? 'complete' : 'finished';
    return {
      program: r.name,
      status,
      start: r.start,
      end: r.ended && r.endedOn ? r.endedOn : r.end,
      ...(at ? { now: (blocks.length > 1 && at.name ? at.name + ', week ' : 'Week ') + at.week + ' of ' + at.weeks } : {}),
      sessions_done: done,
      sessions_planned: sessions.length,
    };
  });
  const builtin = (model.builtinPrograms || []).map((p) => ({ name: p.name, weeks: p.weeks }));
  return { today: todayIso, your_programs: programs, runs, built_in_programs: builtin };
}

// ---- Chronicle (rule 18)

export function chronicleView(pic: Picture, from: string, to: string) {
  const { model } = pic;
  const byId = new Map(model.entries.map((e) => [e.av.id, e]));
  const entries = Object.entries(model.DIARY)
    .map(([id, e]) => ({ x: byId.get(id), e }))
    .filter((r): r is { x: NonNullable<typeof r.x>; e: (typeof r)['e'] } => !!r.x && r.x.iso >= from && r.x.iso <= to)
    .sort((a, b) => (a.x.iso < b.x.iso ? 1 : a.x.iso > b.x.iso ? -1 : 0))
    .map(({ x, e }) => ({
      date: x.iso,
      workout: e.workout,
      ...(e.mood ? { mood: e.mood } : {}),
      ...(e.rpe ? { effort: EFFORT[Math.max(1, Math.min(5, e.rpe)) - 1] } : {}),
      ...(e.note ? { notes: e.note } : {}),
    }));
  return { from, to, entries };
}

// ---- Progress (rule 19)

export function progressView(pic: Picture) {
  const { ctx } = pic;
  const v = pic.progress();
  const thisWeek = Object.fromEntries((v.wkParts as { n: number; label: string }[]).map((p) => [p.label.replace(/ /g, '_'), p.n]));
  const fight = ctx.bossFight;
  const unlocks: { ix: number; day: number | null }[] = ctx.achievements?.unlocks ?? [];
  const latest = [...unlocks]
    .sort((a, b) => (b.day ?? -1) - (a.day ?? -1))
    .slice(0, 5)
    .map((u) => ({ name: ACHIEVEMENTS[u.ix]?.name, ...(u.day != null ? { on: new Date(u.day * DAY).toISOString().slice(0, 10) } : {}) }));
  return {
    today: pic.todayIso,
    streak: {
      days: v.streakCount,
      note: v.streakNote,
      ...(v.shieldLine ? { shield: v.shieldLine.text } : {}),
      longest_days: ctx.longest,
    },
    this_week: thisWeek,
    sessions_per_week: ctx.weekBuckets.map((b: { start: Date; planned: number; done: number }, i: number) => ({
      week_of: isoPlus('1970-01-01', Math.round(Date.UTC(b.start.getFullYear(), b.start.getMonth(), b.start.getDate()) / DAY)),
      planned: b.planned,
      done: b.done,
      ...(i === ctx.thisWeekIx ? { this_week: true } : {}),
    })),
    all_time: Object.fromEntries(v.allTimeStats.map((s: { label: string; value: string; unit: string }) => [s.label.toLowerCase().replace(/ /g, '_'), `${s.value} ${s.unit}`])),
    personal_bests: v.records.map((r: { name: string; value: string }) => ({ name: r.name, best: r.value })),
    rank: {
      name: v.rankName,
      step: v.rankStepLabel,
      xp: ctx.xpTotal,
      line: v.xpLine,
      ...(RANKS[ctx.derivedRank + 1] ? { next: RANKS[ctx.derivedRank + 1].name } : {}),
    },
    ...(fight
      ? { boss_fight: { boss: bossName(fight.k), at_rank: bossRank(fight.k) + 1, hp_left: Math.max(0, fight.hp - fight.dealt), hp: fight.hp, days_left: fight.daysLeft } }
      : {}),
    achievements: { unlocked: unlocks.length, of: ACHIEVEMENTS.length, latest },
    stuck_with: v.stuckWith,
    readiness:
      v.checksReadable
        ? (v.checks as any[]).map((c) => ({
            name: c.title,
            status: c.pillText,
            line: c.line,
            ...(c.stepLine ? { step: c.stepLine } : {}),
            signs: (c.signs as any[]).map((s) => ({ sign: s.title, met: !!s.met, ...(s.where ? { where: s.where } : {}) })),
          }))
        : 'Not available yet.',
  };
}

// ---- The coach's check-in (rule 20)

export function checkInView(row: { result: any; created_at: string } | null, coachOn: boolean) {
  if (!coachOn) return { coach: 'off', note: "The coach is switched off in Moonshot, so there's no check-in." };
  if (!row) return { coach: 'on', check_in: null, note: 'No check-in this week yet. The person can ask for one on Progress.' };
  const r = row.result || {};
  return {
    coach: 'on',
    written: row.created_at,
    headline: r.headline ?? '',
    summary: r.summary ?? '',
    suggestions: (Array.isArray(r.suggestions) ? r.suggestions : []).map((s: any) => ({
      kind: s.kind,
      ...(s.workout ? { workout: s.workout } : {}),
      ...(s.exercise ? { exercise: s.exercise } : {}),
      text: s.text,
    })),
    note: 'Suggestions set aside with "Not now" are kept on the person\'s device, so they still show here.',
  };
}
