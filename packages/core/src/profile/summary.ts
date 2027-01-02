// Profile on one screen (docs/specs/profile-and-settings.md, rules 1–4), worked out from the plan alone: the rank and
// XP, where the next boss is, and each row's line. The web builds the same lines from its derive stages; this is for
// screens that don't have those, such as the phone's Profile. No screen code here.

import { MON3, MONTHS, RANK_LADDER, RANK_XP, type RankColor } from '../constants';
import { dayAbbr, idOf, isoDay, plural, toMinutes } from '../helpers';
import { bossStage } from '../boss/derive';
import { BOSS_COUNT, bossName, bossRank } from '../boss/bosses';
import { achievementStage } from '../achievements/derive';
import { ACHIEVEMENTS } from '../achievements/catalog';
import { FIND_COUNT } from '../moonwalk/catalog';
import { recipeState } from '../moonwalk/recipes';
import { CHARMS } from '../moonwalk/charms';
import { runPlace } from '../programs';
import { shieldsFromPlan } from '../streak/shields';
import { isDone } from '../streak/now';
import type { AchievementInput } from '../replay';
import type { Entry, Model, ProgramRun } from '../types';
import { achievementsMeta, bossesMeta, moonwalkRows, programMeta, programsMeta, questsMeta, rankLine, type MoonwalkRow } from './profileRows';

const dateOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const isoOf = (x: Date) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');

/** What XP, the bosses and the achievements replay from, built from the plan as it was saved. */
export function replayFrom(model: Model, todayIso: string): AchievementInput {
  const today = dateOf(todayIso);
  const Y = today.getFullYear();
  const done = (av: Entry) => isDone(model, av);
  const dayN = (m: number, d: number) => Math.round(Date.UTC(Y, m, d) / 864e5);
  return {
    logic: { model },
    st: { done: model.done, fields: {} },
    Y,
    TODAY_M: today.getMonth(),
    TODAY_D: today.getDate(),
    instList: (exKey) => model.EXV[exKey] || [],
    isDoneEntry: done,
    doneCountAt: (av) => (model.EXV[av.exKey] || []).filter((e) => (model.done[idOf(av)] || []).includes(e.name)).length,
    ENTRIES: model.DIARY,
    distOf: (av) => (av.ride && done(av) && av.actual && av.actual.dist ? av.actual.dist : av.ride ? av.ride.dist : ''),
    actualMinutes: (av) => (av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0),
    nameOf: (n) => n,
    shieldedDays: shieldsFromPlan(model, Y, dayN(today.getMonth(), today.getDate()), done),
  };
}

export interface ProfileProgram {
  /** The program running, or "No program running" with the last one run. */
  title: string;
  meta: string;
  running: boolean;
  runId: string;
  programId: string | null;
}

export interface ProfileSummary {
  rank: { index: number; name: string; color: RankColor; count: number };
  /** XP earned so far. */
  xp: number;
  /** How far along to the next rank, 0–100, for the bar. */
  barPct: number;
  /** Beside the bar: "18% to Dawn guardian · next boss 1 rank away". */
  line: string;
  /** In How XP works: "1,240 XP so far. 160 more to reach Dawn guardian." */
  xpLine: string;
  /** "Training since March 2026", or '' when the account's start isn't known. */
  since: string;
  quests: string;
  program: ProfileProgram | null;
  /** All your programs: null before any program has run. */
  programs: string | null;
  bosses: string;
  /** The bosses beaten (indexes into BOSS_NAMES), for the crest worn on the picture. */
  bossesWon: number[];
  achievements: string;
  /** Moonwalk's rows, once Moonwalk is set up. */
  moonwalk: MoonwalkRow[] | null;
}

/** How far along to the next rank: the bar's percent and its line ("18% to Dawn guardian"), as Progress and Profile
 * both say it. A boss standing at this rank holds the next one back until it's beaten, however much XP there is. */
export function rankStanding(xpTotal: number, derivedRank: number, fight: { k: number } | null): { rankPct: number; rankProgress: string } {
  const ladder = RANK_LADDER;
  const rankFloor = derivedRank === 0 ? 0 : RANK_XP[derivedRank - 1];
  const rankCeil = RANK_XP[derivedRank];
  const rankPct = Math.min(100, Math.round(((xpTotal - rankFloor) / Math.max(1, rankCeil - rankFloor)) * 100));
  const nextRankName = ladder[derivedRank + 1] ? ladder[derivedRank + 1].name : ladder[derivedRank].next;
  const bossHold = fight && derivedRank === bossRank(fight.k) && ladder[derivedRank + 1] ? bossName(fight.k) : '';
  const rankProgress =
    xpTotal === 0
      ? 'Finish your first exercise to start toward ' + nextRankName + '.'
      : bossHold && rankPct >= 100
        ? 'Beat ' + bossHold + ' to reach ' + nextRankName
        : rankPct === 0
          ? 'New rank: ' + ladder[derivedRank].name + '. On to ' + nextRankName + '.'
          : rankPct + '% to ' + nextRankName;
  return { rankPct, rankProgress };
}

export function profileSummary(model: Model, todayIso: string, createdAt: string | null = null): ProfileSummary {
  const ctx = replayFrom(model, todayIso);
  const { xpTotal, derivedRank, bossFight: f, bossWins, xpLog } = bossStage(ctx);
  const ladder = RANK_LADDER;
  const { rankPct, rankProgress } = rankStanding(xpTotal, derivedRank, f);
  const rankCeil = RANK_XP[derivedRank];
  const nextRankName = ladder[derivedRank + 1] ? ladder[derivedRank + 1].name : ladder[derivedRank].next;
  const xpLeft = Math.max(0, rankCeil - xpTotal);
  const bossHold = f && derivedRank === bossRank(f.k) && ladder[derivedRank + 1] ? bossName(f.k) : '';
  const xpToGo = bossHold
    ? xpLeft
      ? xpLeft.toLocaleString('en-US') + ' more, and beat ' + bossHold + ', to reach ' + nextRankName + '.'
      : 'Beat ' + bossHold + ' to reach ' + nextRankName + '.'
    : xpLeft
      ? xpLeft.toLocaleString('en-US') + ' more to reach ' + nextRankName + '.'
      : 'The top rank.';
  const nextK = bossWins.length;
  const boss = f
    ? { fighting: true, name: bossName(f.k), away: f.daysLeft === 1 ? 'Last day' : f.daysLeft + ' days left' }
    : nextK < BOSS_COUNT
      ? { fighting: false, name: 'Rank ' + (bossRank(nextK) + 1) + ' · ' + ladder[bossRank(nextK)].name, away: plural(bossRank(nextK) - derivedRank, 'rank') + ' away' }
      : null;

  const created = new Date(createdAt ?? '');
  const since = isNaN(created.getTime()) ? '' : 'Training since ' + MONTHS[created.getMonth()] + ' ' + created.getFullYear();

  // Quests: one a day with something planned, cleared once every session on it is done.
  const byDay = new Map<string, boolean>();
  model.entries.forEach((x) => {
    if (x.iso > todayIso) return;
    byDay.set(x.iso, (byDay.get(x.iso) ?? true) && isDone(model, x.av));
  });
  const today = dateOf(todayIso);
  let wkAll = 0,
    wkDays = 0,
    wkDone = 0;
  for (let i = 0; i < 7; i++) {
    const iso = isoOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + i));
    const list = model.entries.filter((x) => x.iso === iso);
    wkAll += list.length;
    if (!list.length) continue;
    wkDays++;
    if (list.every((x) => isDone(model, x.av))) wkDone++;
  }
  const questDays = byDay.size;
  const cleared = [...byDay.values()].filter(Boolean).length;
  const quests = questsMeta({ weekLabel: wkDone + ' of ' + wkDays + ' cleared', weekHas: wkAll > 0, allTimeLabel: cleared + ' of ' + questDays, allTimeHas: questDays > 0 });

  // Achievements: how many, and the latest with when.
  const ach = achievementStage(ctx, { bossWins, xpLog });
  const todayN = Math.round(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 864e5);
  const when = (day: number | null) => {
    if (day == null) return 'From the start';
    if (day === todayN) return 'Today';
    if (day === todayN - 1) return 'Yesterday';
    const d = new Date(day * 864e5);
    return MON3[d.getUTCMonth()] + ' ' + d.getUTCDate() + (d.getUTCFullYear() === today.getFullYear() ? '' : ', ' + d.getUTCFullYear());
  };
  const latest = ach.unlocks[ach.unlocks.length - 1];
  const achievements = achievementsMeta(
    ach.unlocks.length.toLocaleString('en-US') + ' of ' + ach.total.toLocaleString('en-US'),
    latest ? { name: ACHIEVEMENTS[latest.ix].name, when: when(latest.day) } : null,
  );

  // Moonwalk: the Starbook and the charms held, once it's set up.
  let moonwalk: MoonwalkRow[] | null = null;
  if (model.moonwalkReady) {
    const found = model.found || [];
    const stamped = new Set(found.map((r) => r.findId)).size;
    const charms = model.charms || [];
    const held = model.charmsReady ? charms.filter((r) => r.kind === 'charm' && !r.used).length : 0;
    const recipes = model.charmsReady ? recipeState(found, charms, bossWins, model.entries) : null;
    moonwalk = moonwalkRows({ found: stamped, total: FIND_COUNT, held, recipes: recipes ? recipes.known.size + ' of ' + CHARMS.length + ' recipes' : '', charmsReady: !!model.charmsReady });
  }

  return {
    rank: { index: derivedRank, name: ladder[derivedRank].name, color: ladder[derivedRank].color, count: ladder.length },
    xp: xpTotal,
    barPct: rankPct,
    line: rankLine(rankProgress, boss),
    xpLine: xpTotal.toLocaleString('en-US') + ' XP so far. ' + xpToGo,
    since,
    quests,
    ...programRows(model, todayIso),
    bossesWon: bossWins.map((w) => w.k),
    bosses: bossesMeta(bossWins.length + ' of ' + BOSS_COUNT + ' beaten', f ? bossName(f.k) : null),
    achievements,
    moonwalk,
  };
}

/** The program row and All your programs, as the web's program history has them. */
function programRows(model: Model, todayIso: string): { program: ProfileProgram | null; programs: string | null } {
  const byId = new Map((model.programs || []).map((p) => [p.id, p]));
  // What a run's blocks are: as it was when it started, or (for an older run) its program as it is now. Only their
  // weeks and how many sessions a week matter here.
  const blocksOf = (r: ProgramRun): { name: string; weeks: number; perWeek: number }[] | null => {
    if (r.snapshot) return r.snapshot.blocks.map((b) => ({ name: b.name, weeks: b.weeks, perWeek: b.days.flat().length }));
    const p = r.programId ? byId.get(r.programId) : null;
    if (!p) return null;
    return p.blocks.map((b) => ({ name: b.name, weeks: b.weeks, perWeek: b.workouts.filter((w) => !b.byWeek || (w.week || 1) === 1).reduce((n, w) => n + w.days.length, 0) }));
  };
  const runs = (model.programRuns || []).map((r) => ({ r, blocks: blocksOf(r) })).filter((x): x is { r: ProgramRun; blocks: NonNullable<ReturnType<typeof blocksOf>> } => !!x.blocks);
  if (!runs.length) return { program: null, programs: null };
  const sessionsOf = (id: string) => model.entries.filter((e) => e.av.program?.runId === id);
  const doneOf = (id: string) => sessionsOf(id).filter((e) => e.av.s === 'c').length;
  const totalOf = (r: ProgramRun, b: { weeks: number; perWeek: number }[]) => b.slice(r.startBlock).reduce((n, x) => n + x.weeks * x.perWeek, 0);
  const running = (r: ProgramRun) => !r.ended && r.end >= todayIso;
  const endOf = (r: ProgramRun) => (r.ended && r.endedOn ? r.endedOn : r.end);
  const where = (r: ProgramRun, b: { name: string; weeks: number }[]) => {
    if (r.start > todayIso) return 'Starts ' + isoDay(r.start);
    const at = runPlace(b, r.start, r.startBlock, todayIso, r.pushes);
    if (!at) return '';
    return (b.length > 1 ? (b[at.block].name || 'Block ' + (at.block + 1)) + ' · ' : '') + 'week ' + at.week + ' of ' + at.weeks;
  };
  const live = runs.filter(({ r }) => running(r)).sort((a, b) => (a.r.start < b.r.start ? -1 : 1));
  const current = live.find(({ r }) => r.start <= todayIso) || live[0] || null;
  const programs = programsMeta(runs.length, !!current);
  if (current) {
    const { r, blocks } = current;
    const next = sessionsOf(r.id).find((e) => e.iso >= todayIso && e.av.s !== 'c');
    const nextLine = next ? next.av.name + ', ' + dayAbbr(dateOf(next.iso).getDay()) + ' ' + isoDay(next.iso) : '';
    return { program: { title: r.name, meta: programMeta(where(r, blocks), nextLine), running: true, runId: r.id, programId: r.programId }, programs };
  }
  const last = runs.filter(({ r }) => !running(r)).sort((a, b) => (endOf(a.r) < endOf(b.r) ? 1 : -1))[0];
  const { r, blocks } = last;
  const total = totalOf(r, blocks);
  const finished = !r.ended && total > 0 && doneOf(r.id) >= total * 0.75;
  return {
    program: {
      title: 'No program running',
      meta: 'Last: ' + r.name + ', ' + (finished ? 'finished ' : 'ended ') + isoDay(endOf(r)) + ' (' + doneOf(r.id) + ' of ' + plural(total, 'session') + ').',
      running: false,
      runId: r.id,
      programId: r.programId,
    },
    programs,
  };
}

/** The bosses beaten (indexes into BOSS_NAMES), for boss loot such as Settings → Color's Gold and Peach. */
export function bossesWon(model: Model, todayIso: string): number[] {
  return bossStage(replayFrom(model, todayIso)).bossWins.map((w) => w.k);
}
