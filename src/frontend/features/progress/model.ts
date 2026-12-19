import { weekRow } from '@/frontend/features/progress/weekRow';
import { stuckWith } from '@/frontend/features/progress/stuckWith';
import { longestHolds } from '@/frontend/features/progress/holds';
import {
  checkView,
  lastAnswer,
  MAX_CHECKS,
  moveUpLine,
  quickChecksDue,
  readyIn,
  signsOf,
  startingStep,
  stepMarks,
  stepsOf,
  toGetThere,
  usualReps,
  type Check,
  type ReadinessFacts,
} from '@/frontend/features/progress/readiness';
import { plannedFrom, plannedWith, withSession, workoutsFrom } from '@/frontend/features/progress/readinessData';
import { beforeMoveUp, endsUndo, finishNews, movedUp, moveUpOffers, moveUpPlan } from '@/frontend/features/progress/moveUp';
import { closeTrial, trialDue, trialExercises, trialLine, trialName, trialResults } from '@/frontend/features/progress/trials';
import { daysText as prepDaysText, prepDose, prepPlan, trainDays, type PrepItem } from '@/frontend/features/progress/prep';
import { SKILLS, skillById, type SkillId } from '@/frontend/shared/skills';
import { newBestsIn, repeatDates, weekReview, xpIn } from '@/frontend/features/progress/weekReview';
import { ACHIEVEMENTS } from '@/frontend/features/achievements/catalog';
import * as db from '@/frontend/data/plannerData';
import { vendorOn } from '@/shared/vendors';
import { DOW3, DOWFULL, MON3, MONTHS, RANKS } from '@/frontend/shared/constants';
import { bossName, bossRank } from '../boss/bosses';
import { displayName } from '@/shared/auth';
import { plural, questSeed, dayAbbr, isoOf, noticePatch, isoDay, weekendOf } from '@/frontend/shared/helpers';
import type { Ctx } from '../planner/store/types';
import { MOOD_COLORS, MOODS } from '@moonshot/design-system/icons';
import { iconSvg } from '@/frontend/shared/icons';
import { splitSide } from '@/frontend/shared/sides';
import { exerciseIdByName as exerciseIdOf } from '@/frontend/features/spellbook/exerciseId';
import type { DayStatus } from '@moonshot/design-system/status-dot';

// Progress and profile: streaks, weekly chart, records, XP and the rank ladder.
export function progressVals(ctx: Ctx) {
  const {
    logic,
    derivedRank,
    st,
    xpTotal,
    rankCeil,
    XP_STEPS,
    rankPct,
    streak,
    shieldUsedOn,
    shieldedDays,
    todayLogged,
    plannedByDay,
    todayKey,
    Y,
    TODAY_M,
    TODAY_D,
    relM,
    dayComplete,
    weekBuckets,
    barSel,
    nameOf,
    thisWeekIx,
    completedSessions,
    totalSessions,
    questCounts,
    questDayCount,
    questsClearedCount,
    longest,
    weeklyAvg,
    weeklyAvgSpan,
    allTimeAvg,
    moodCounts,
    moodTotal,
    bestByEx,
    longestRide,
    longestRun,
    weekAll,
    nextUp,
    todayDate,
    entriesAt,
    isDoneEntry,
    bossFight,
  } = ctx;
  // An exercise's page by its name (either side counting): in your exercises, the built-ins, then your workouts.
  const exerciseIdByName = (name: string) => exerciseIdOf(logic.model, ctx.EX, name);
  // The next session from today on, not done, with this exercise: where a coach swap is made.
  const coachNext = (exercise: string) => {
    const key = (n: string) => splitSide(n).base.trim().toLowerCase();
    const today = isoOf(new Date());
    return (logic.model?.entries ?? []).find(
      (x) => x.iso >= today && x.av.s !== 'c' && (logic.model?.EXV[x.av.exKey] ?? []).some((e) => key(e.name) === key(exercise)),
    );
  };
  // A week by its dates: "Sep 20–26", or "Aug 30 – Sep 5" across a month.
  const weekRange = (b) =>
    b.start.getMonth() === b.end.getMonth()
      ? MON3[b.start.getMonth()] + ' ' + b.start.getDate() + '–' + b.end.getDate()
      : MON3[b.start.getMonth()] + ' ' + b.start.getDate() + ' – ' + MON3[b.end.getMonth()] + ' ' + b.end.getDate();
  const weekName = (ix) => (ix === thisWeekIx ? 'This week' : ix === thisWeekIx - 1 ? 'Last week' : 'Week of ' + weekRange(weekBuckets[ix]));
  const selWeek = weekBuckets[barSel] || { sessions: [], planned: 0, done: 0 };
  // The next rank by its full name, as the ladder writes it ("Novice guardian"); past the top, the next season.
  const nextRankName = RANKS[derivedRank + 1] ? RANKS[derivedRank + 1].name : RANKS[derivedRank].next;
  const xpLeft = Math.max(0, rankCeil - xpTotal);
  // A boss standing at this rank holds the next one back until it's beaten, however much XP there is.
  const bossHold = bossFight && derivedRank === bossRank(bossFight.k) && RANKS[derivedRank + 1] ? bossName(bossFight.k) : '';
  const xpToGo = bossHold
    ? xpLeft
      ? xpLeft.toLocaleString('en-US') + ' more, and beat ' + bossHold + ', to reach ' + nextRankName + '.'
      : 'Beat ' + bossHold + ' to reach ' + nextRankName + '.'
    : xpLeft
      ? xpLeft.toLocaleString('en-US') + ' more to reach ' + nextRankName + '.'
      : 'The top rank.';
  const statusOf = (x) => (x.done ? 'Done' : ctx.sessionStatus(relM(x.date), x.date.getDate(), x.av));
  // How far to the next rank, on Progress and Profile, and under the week in review's XP.
  const rankProgress =
      xpTotal === 0
        ? 'Finish your first exercise to start toward ' + nextRankName + '.'
        : bossHold && rankPct >= 100
          ? 'Beat ' + bossHold + ' to reach ' + nextRankName
          : rankPct === 0
          ? 'New rank: ' + RANKS[derivedRank].name + '. On to ' + nextRankName + '.'
          : rankPct + '% to ' + nextRankName;
  // The week in review (docs/specs/progress.md): this week on Saturday, last week on Sunday.
  const dayOfDate = (dt: Date) => Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 864e5);
  const isoOfDay = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
  const weekday = todayDate.getDay();
  const reviewIx = weekday === 6 ? thisWeekIx : weekday === 0 ? thisWeekIx - 1 : -1;
  const reviewWeek = weekBuckets[reviewIx];
  const review = (() => {
    if (!reviewWeek) return null;
    const start = dayOfDate(reviewWeek.start);
    const end = dayOfDate(reviewWeek.end);
    const within = (day: number | null) => day != null && day >= start && day <= end;
    return weekReview({
      label: reviewIx === thisWeekIx ? 'Your week' : 'Last week',
      range: weekRange(reviewWeek),
      done: reviewWeek.done,
      planned: reviewWeek.planned,
      bests: newBestsIn(ctx.liftDays ?? [], start, end),
      xp: xpIn(ctx.xpLog ?? [], start, end),
      rankLine: rankProgress,
      achievements: (ctx.achievements?.unlocks ?? []).filter((u) => within(u.day)).map((u) => ACHIEVEMENTS[u.ix]?.name).filter(Boolean),
      bosses: (ctx.bossWins ?? []).filter((w) => within(w.day)).map((w) => bossName(w.k)),
      ready: readyIn(st.checks ?? [], isoOfDay(start), isoOfDay(end)),
      endsToday: reviewIx === thisWeekIx,
    });
  })();
  // Planning a week: nothing planned from today to Saturday. Repeat last week copies its sessions seven days on.
  const todayDay = dayOfDate(todayDate);
  const thisWeek = weekBuckets[thisWeekIx];
  const aheadThisWeek = (thisWeek?.sessions ?? []).filter((x) => dayOfDate(x.date) >= todayDay).length;
  const repeats = repeatDates(
    (weekBuckets[thisWeekIx - 1]?.sessions ?? []).map((x) => ({ day: dayOfDate(x.date), id: x.av.id as string })),
    todayDay,
  );
  // Readiness (docs/specs/progress.md, rules 19 to 25): each check against the workouts done, counted when asked for.
  const checkList: Check[] = st.checks ?? [];
  const todayIso = isoOf(todayDate);
  let facts: ReadinessFacts | null = null;
  const readyFacts = (): ReadinessFacts =>
    (facts ??= {
      today: todayIso,
      workouts: workoutsFrom({ ...logic.model, done: st.done || {}, setLog: st.setLog || logic.model.setLog || {} }),
      streak,
    });
  const setChecks = (checks: Check[]) => logic.s({ checks });
  const patchLocal = (id: string, patch: Partial<Check>) => setChecks((logic.state.checks ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)));
  // Move up (rules 23 and 24): the data as the planner has it now, with today's ticks and logged sets.
  const liveData = () => ({ ...logic.model, done: st.done || {}, setLog: st.setLog || logic.model.setLog || {} });
  // A Trial waiting on the calendar is its own session: never a day for Move up or prep (rule 27).
  const trialIds = new Set(checkList.map((c) => c.trial?.entryId).filter(Boolean));
  const plannedNow = () => plannedFrom(logic.model, todayIso).filter((p) => !trialIds.has(p.entryId));
  const offers = () => moveUpOffers(checkList, readyFacts(), plannedNow());
  /** Moves a check up: swaps its step's exercises (or sets its weight) from `fromIso` on, saves the next step, and
   * keeps what Undo needs. */
  const moveUp = async (checkId: string, fromIso: string, where: string): Promise<boolean> => {
    const c = (logic.state.checks ?? []).find((x) => x.id === checkId);
    const plan = c && moveUpPlan(c);
    if (!c || !plan) return false;
    const skill = skillById(c.skill);
    const after = movedUp(c, todayIso);
    let undo: NonNullable<typeof st.movedUp>['undo'] | null = null;
    const ok = await logic.save(async () => {
      if (c.type === 'weight') {
        const weights = await db.setWeight(c.name, c.target ?? 0, fromIso);
        undo = { kind: 'weight', exercise: c.name, weights, fromIso };
      } else {
        await db.swapStep(plan.from, plan.to, skill?.areas ?? [], fromIso);
        undo = { kind: 'step', from: plan.to.map((d) => d.exercise), to: stepsOf(c)?.step.work ?? [], areas: skill?.areas ?? [], fromIso };
      }
      if (!(await db.patchCheck(checkId, () => after))) throw new Error('That didn’t save. Try again once you’re back online.');
    });
    if (!ok || !undo) return false;
    const text = c.type === 'weight' ? c.name + ' is at ' + plan.name + ' from now on.' : 'Moved up to ' + plan.name + '.';
    patchLocal(checkId, after);
    logic.s({ movedUp: { checkId, where, text, before: beforeMoveUp(c), undo }, announce: text });
    return true;
  };
  // Not today, or Not yet: asked again on a workout after this day.
  const notToday = (checkId: string, iso: string) => {
    patchLocal(checkId, { askAfter: iso });
    void db.patchCheck(checkId, () => ({ askAfter: iso })).catch(() => false);
  };
  // Trials (rules 26 to 28). Closes a Trial once its session is done (or gone), then puts the next one due on the
  // calendar. Run when the checks load.
  const syncTrials = async () => {
    const entries = logic.model.entries;
    if (!entries.length) return;
    for (const c of logic.state.checks ?? []) {
      if (!c.trial) continue;
      const e = entries.find((x) => String(x.av.id) === c.trial!.entryId);
      if (e && e.av.s !== 'c') continue;
      const workout = e ? (workoutsFrom({ ...liveData(), entries: [e] })[0] ?? null) : null;
      const patch: Partial<Check> = e ? closeTrial(c, workout) : { trial: undefined };
      if (await db.patchCheck(c.id, () => patch).catch(() => false)) patchLocal(c.id, patch);
    }
    const checks = logic.state.checks ?? [];
    const due = trialDue(checks, { ...readyFacts(), today: todayIso }, plannedFrom(logic.model, todayIso));
    const c = due && checks.find((x) => x.id === due.checkId);
    if (!due || !c) return;
    let trial: Check['trial'];
    await logic.saveOnce('trial', async () => {
      const entryId = await db.scheduleTrial(trialName(c), trialExercises(c), due.iso);
      if (!entryId) return;
      trial = { entryId, iso: due.iso };
      if (!(await db.patchCheck(c.id, () => ({ trial })))) throw new Error('That didn’t save. Try again once you’re back online.');
    });
    if (trial) patchLocal(c.id, { trial });
  };
  // Lifts with a logged or planned weight, for A heavier weight.
  const weightBest: Record<string, number> = {};
  Object.entries(bestByEx as Record<string, number>).forEach(([n, w]) => w > 0 && (weightBest[n] = w));
  return {
    // Empty states: say what will show up, instead of "0 of 0" or a bare heading.
    wkEmpty: weekAll.length === 0,
    wkHas: weekAll.length > 0,
    ticksEmpty: !Object.keys(plannedByDay).some((k) => {
      const [m, d] = k.split('|').map(Number);
      return m * 100 + d <= TODAY_M * 100 + TODAY_D;
    }),
    questsNone: questDayCount === 0,
    questsHas: questDayCount > 0,
    moodEmpty: Object.keys(moodCounts).length === 0,
    recordsEmpty: Object.keys(bestByEx).length === 0 && !(ctx.holds ?? []).length && !longestRide && !longestRun,
    monthLabel: MONTHS[TODAY_M],
    rankName: RANKS[derivedRank].name,
    // For the rank-up transformation (Celebration, in @moonshot/design-system/celebration).
    rankIndex: derivedRank,
    rankNext: nextRankName,
    rankGemFill: derivedRank === RANKS.length - 1 ? 'var(--gradient-gem)' : RANKS[derivedRank].gem,
    rankStepLabel: 'Rank ' + (derivedRank + 1) + ' of ' + RANKS.length,
    ranksAside: 'Rank ' + (derivedRank + 1) + ' of ' + RANKS.length + ' · ' + xpTotal.toLocaleString('en-US') + ' XP',
    xpInfoOpen: !!st.xpInfo,
    toggleXpInfo: () => logic.s({ xpInfo: !st.xpInfo }),
    // Says how far is left, which matches the bar's "N% to …" (both count from this rank, not from zero).
    xpLine: xpTotal.toLocaleString('en-US') + ' XP so far. ' + xpToGo,
    ranksOpen: !!st.ranksOpen,
    openRanks: () => logic.s({ ranksOpen: true }),
    closeRanks: () => logic.s({ ranksOpen: false }),
    rankLadder: RANKS.map((r, ix) => {
      const cur = ix === derivedRank;
      const reached = ix < derivedRank;
      return {
        label: r.name,
        req: ix === 0 ? 'Start' : XP_STEPS[ix - 1].toLocaleString('en-US') + ' XP',
        cur,
        reached,
        pill: r.pill,
        gemFill: ix === RANKS.length - 1 ? 'var(--gradient-gem)' : r.gem,
        gemFaded: !(cur || reached),
      };
    }),
    profileName: displayName(logic.auth.account, logic.model.profile?.name),
    profileInitial: displayName(logic.auth.account, logic.model.profile?.name).charAt(0).toUpperCase(),
    profilePicture: logic.auth.account?.picture ?? '',
    // The gem on the avatar's badge. The last rank's own gem is white, which the white badge would hide.
    avatarGem: derivedRank === RANKS.length - 1 ? 'var(--gradient-gem)' : RANKS[derivedRank].gem,
    // When their account was created. Empty for a session that predates the claim, and the line then stays out.
    profileSince: (() => {
      const created = new Date(logic.auth.account?.createdAt ?? '');
      return isNaN(created.getTime()) ? '' : 'Training since ' + MONTHS[created.getMonth()] + ' ' + created.getFullYear();
    })(),
    rankPill: RANKS[derivedRank].pill,
    rankGemColor: RANKS[derivedRank].gem,
    rankBarPct: rankPct,
    rankProgress,
    streakCount: streak,
    // "3 day streak", like the calendar's streak pill, whatever the number.
    streakUnit: 'day',
    streakNote: todayLogged
      ? 'Today is done.'
      : streak > 0
        ? plannedByDay[todayKey]
          ? 'Today’s quest is waiting. Finish it to reach ' + (streak + 1) + '.'
          : 'Rest day — the streak holds.'
        : 'Finish everything planned for a day to start one.',
    // This week's streak shield, under the streak while there is one to keep: ready, or the day it covered.
    shieldLine:
      streak > 0
        ? shieldUsedOn == null
          ? { used: false, lead: 'Shield ready.', rest: ' Miss one day this week and your streak holds.' }
          : { used: true, lead: 'Shield used', rest: ' on ' + DOWFULL[new Date(shieldUsedOn * 864e5).getUTCDay()] + '. A new one comes Sunday.' }
        : null,
    weekReview: review,
    // Readiness: undefined until loaded; the card stays hidden when the checks can't be read.
    checksLoaded: st.checks !== undefined,
    checksReadable: st.checks != null,
    checks: checkList.map((c) => {
      const view = checkView(c, readyFacts());
      const steps = stepsOf(c);
      return {
        ...view,
        type: c.type,
        stepLine: steps ? 'Step ' + (steps.index + 1) + ' of ' + steps.count + ': ' + steps.step.name.toLowerCase() : '',
        getThere: view.ready ? [] : toGetThere(c, view, (ex) => plannedWith(logic.model, ex, todayIso), todayIso),
        moveUp: view.pill === 'reached' ? '' : moveUpLine(c),
        steps: stepMarks(c, view.pill === 'reached'),
        date: c.date ?? '',
        trial: c.trial ? { line: trialLine(c.trial.iso), iso: c.trial.iso } : null,
        // Build my prep (coach spec, rule 42): a dated check, not ready, its date still ahead, with days trained before it.
        left: view.signs.filter((s) => !s.met).map((s) => s.title),
        prepDays: c.date && !view.ready && view.pill !== 'passed' ? trainDays(plannedNow(), todayIso, c.date) : [],
      };
    }),
    checksFull: checkList.length >= MAX_CHECKS,
    skillChoices: SKILLS.map((k) => ({ id: k.id, name: k.name })),
    // Where a new skill check would start (rule 22): "You're on step 3 of 5: slow lowers."
    skillStart: (id: SkillId) => {
      const i = startingStep(id, readyFacts());
      const sk = SKILLS.find((k) => k.id === id)!;
      return { step: i, count: sk.steps.length, name: sk.steps[i].name };
    },
    weightChoices: Object.keys(weightBest).sort((a, b) => a.localeCompare(b)),
    weightBest: (exercise: string) => weightBest[exercise] ?? 0,
    weightReps: (exercise: string) => usualReps(exercise, readyFacts()),
    loadChecks: () =>
      db.listChecks(todayIso).then(
        (checks) => {
          logic.s({ checks });
          void syncTrials().catch(() => undefined);
        },
        () => logic.s({ checks: null }),
      ),
    // A waiting Trial moved to another day, or taken off (rule 27). Taken off, the next comes two weeks on.
    moveTrial: async (checkId: string, iso: string): Promise<boolean> => {
      const c = (logic.state.checks ?? []).find((x) => x.id === checkId);
      if (!c?.trial || !iso) return false;
      const trial = { entryId: c.trial.entryId, iso };
      const ok = await logic.save(async () => {
        await db.moveSession(c.trial!.entryId, iso);
        if (!(await db.patchCheck(checkId, () => ({ trial })))) throw new Error('That didn’t save. Try again once you’re back online.');
      });
      if (ok) patchLocal(checkId, { trial });
      return ok;
    },
    removeTrial: async (checkId: string): Promise<boolean> => {
      const c = (logic.state.checks ?? []).find((x) => x.id === checkId);
      if (!c?.trial) return false;
      const patch: Partial<Check> = { trial: undefined, lastTrial: todayIso };
      const ok = await logic.save(async () => {
        await db.deletePlanEntries([c.trial!.entryId]);
        if (!(await db.patchCheck(checkId, () => patch))) throw new Error('That didn’t save. Try again once you’re back online.');
      });
      if (ok) patchLocal(checkId, patch);
      return ok;
    },
    // The Finish sheet of a Trial (rule 28): its quick checks to answer, and how it went counted with this workout.
    finishTrial: (() => {
      const id = st.entryId;
      if (!st.finish || st.finish.correcting || !id) return null;
      const c = checkList.find((x) => x.trial?.entryId === String(id));
      if (!c) return null;
      const data = withSession(liveData(), String(id), true);
      const e = data.entries.find((x) => String(x.av.id) === String(id));
      const workout = e ? (workoutsFrom({ ...data, entries: [e] })[0] ?? null) : null;
      const quick = signsOf(c).flatMap((s) => (s.kind === 'check' ? [{ id: s.id, question: s.question, unit: s.unit ?? '', now: lastAnswer(c, s.id)?.value ?? 0 }] : []));
      return { checkId: c.id, name: trialName(c), quick, results: (answers: Record<string, number | undefined>) => trialResults(c, workout, answers) };
    })(),
    saveTrialAnswers: async (checkId: string, answers: Record<string, number>): Promise<boolean> => {
      const c = (logic.state.checks ?? []).find((x) => x.id === checkId);
      if (!c) return false;
      const patch = (x: Check): Partial<Check> => {
        const all = { ...(x.answers ?? {}) };
        Object.entries(answers).forEach(([k, v]) => (all[k] = [...(all[k] ?? []), { on: todayIso, value: v }].slice(-52)));
        return { answers: all };
      };
      const ok = await db.patchCheck(checkId, patch).catch(() => false);
      if (ok) patchLocal(checkId, patch(c));
      return ok;
    },
    addCheck: async (check: Omit<Check, 'id' | 'setOn'>): Promise<boolean> => {
      const saved = await db.addCheck({ ...check, setOn: todayIso }, todayIso).catch(() => null);
      if (saved) setChecks([...(logic.state.checks ?? []), saved]);
      return !!saved;
    },
    removeCheck: async (id: string): Promise<boolean> => {
      const ok = await db.removeCheck(id).catch(() => false);
      if (ok) setChecks((logic.state.checks ?? []).filter((c) => c.id !== id));
      return ok;
    },
    // A check seen Ready (or its last step reached) for the first time keeps today as that day (rule 23).
    markChecksReady: (ids: string[]) => {
      ids.forEach((id) => {
        const c = (logic.state.checks ?? []).find((x) => x.id === id);
        if (!c) return;
        const view = checkView(c, readyFacts());
        const patch: Partial<Check> = view.pill === 'reached' ? { reachedOn: todayIso, readyOn: c.readyOn ?? todayIso } : { readyOn: todayIso };
        patchLocal(id, patch);
        void db.patchCheck(id, () => patch).catch(() => false);
      });
    },
    // Move up on the Day view (rule 24): the offers, each on the next workout that holds its step.
    moveUpOffers: checkList.length ? offers() : [],
    moveUp,
    notToday,
    movedUp: st.movedUp ?? null,
    undoMoveUp: async (): Promise<boolean> => {
      const m = logic.state.movedUp;
      if (!m) return false;
      const ok = await logic.save(async () => {
        const u = m.undo;
        if (u.kind === 'weight') await db.restoreWeights(u.exercise, u.weights, u.fromIso);
        else await db.swapStep(u.from, u.to, u.areas, u.fromIso, true);
        if (!(await db.patchCheck(m.checkId, () => m.before))) throw new Error('That didn’t save. Try again once you’re back online.');
      });
      if (ok) {
        patchLocal(m.checkId, m.before);
        logic.s({ movedUp: null, announce: 'Moved back.' });
      }
      return ok;
    },
    // Undo lasts until you leave where it was done (the day, or the Finish sheet).
    // A day's key also clears the Undo shown inside one of its workouts (day + '@' + the workout).
    clearMovedUp: (where: string) => endsUndo(logic.state.movedUp?.where, where) && logic.s({ movedUp: null }),
    // The Finish sheet (rule 23): what finishing this workout does to your checks, counted with it and without it.
    finishReadiness: (() => {
      const id = st.entryId;
      if (!checkList.length || !st.finish || st.finish.correcting || !id) return null;
      const data = liveData();
      const f = (done: boolean): ReadinessFacts => ({ today: todayIso, workouts: workoutsFrom(withSession(data, String(id), done)), streak });
      const news = finishNews(checkList, f(false), f(true), plannedNow().filter((p) => p.entryId !== String(id)));
      return news.ready || news.also ? news : null;
    })(),
    // Build my prep's look-over and Add to my plan (coach spec, rules 42 and 43).
    prepLook: (items: PrepItem[], date: string) => {
      const plan = prepPlan(items, plannedNow(), todayIso, date);
      return {
        lines: plan.items.map((x) => ({ text: prepDose(x), days: prepDaysText(x.days) })),
        summary: 'Adds to your ' + prepDaysText(Array.from(new Set(plan.items.flatMap((x) => x.days)))) + ' workouts through ' + isoDay(date) + '.',
        workouts: plan.workouts,
        items: plan.items.map((x) => ({ exercise: x.exercise, sets: x.sets + ' × ' + (x.seconds ? x.seconds + ' sec' : x.reps ?? 1), entryIds: x.entryIds })),
      };
    },
    addPrep: (items: { exercise: string; sets: string; entryIds: string[] }[]) => logic.save(() => db.addPrep(items, todayIso)),
    undoPrep: (items: { exercise: string; entryIds: string[] }[]) => logic.save(() => db.removePrep(items, todayIso)),
    // The weekend's quick checks, in the week in review (rule 25): the first one still to ask.
    quickCheck: (() => {
      if (!checkList.length) return null;
      const due = quickChecksDue(checkList, readyFacts());
      const q = due[0];
      if (!q) return null;
      const ofCheck = due.filter((x) => x.check.id === q.check.id).length;
      const last = q.check.answers?.[q.sign.id]?.slice(-1)[0];
      return {
        checkId: q.check.id,
        signId: q.sign.id,
        // "Ski season · 1 of 2"
        eyebrow: checkView(q.check, readyFacts()).title + (ofCheck > 1 ? ' · 1 of ' + ofCheck : ''),
        question: q.sign.question,
        last: q.last,
        unit: q.sign.unit,
        now: last?.value ?? 0,
        // A check's quick checks are asked together; the weekend is marked asked once its last one is answered.
        lastOfCheck: ofCheck === 1,
      };
    })(),
    answerQuickCheck: async (checkId: string, signId: string, value: number | null, lastOfCheck: boolean): Promise<boolean> => {
      const weekend = weekendOf(todayIso);
      if (!weekend) return false;
      const answer = value == null ? null : { on: todayIso, value };
      const c = (logic.state.checks ?? []).find((x) => x.id === checkId);
      if (!c) return false;
      // Skip leaves the whole check for next weekend; Save keeps the answer, and the check's next quick check comes up.
      const patch = (x: Check): Partial<Check> => ({
        ...(answer ? { answers: { ...(x.answers ?? {}), [signId]: [...(x.answers?.[signId] ?? []), answer].slice(-52) } } : {}),
        ...(lastOfCheck || !answer ? { askedFor: weekend } : {}),
      });
      const ok = await db.patchCheck(checkId, patch).catch(() => false);
      if (ok) patchLocal(checkId, patch(c));
      return ok;
    },
    // What you stuck with: "Dead Hang", "Since Nov 9 · 5 of 5 weeks".
    stuckWith: stuckWith(ctx.doneSessions ?? [], dayOfDate(todayDate)).map((x) => {
      const d = new Date(x.since * 864e5);
      return { name: x.name, line: 'Since ' + MON3[d.getUTCMonth()] + ' ' + d.getUTCDate() + ' · ' + x.weeks + ' of ' + x.of + ' weeks' };
    }),
    // On Sunday the review is last week's, so This week still follows it; on Saturday the review takes its place.
    showThisWeek: !review || reviewIx !== thisWeekIx,
    planWeek: aheadThisWeek === 0,
    repeatCount: repeats.length,
    repeatWeek: () =>
      logic
        .saveOnce(
          'repeat-week',
          () => Promise.all(repeats.map((r) => db.copySession(r.id, [isoOfDay(r.to)]))),
          noticePatch(plural(repeats.length, 'session') + (repeats.length === 1 ? ' is' : ' are') + ' on this week.', 'day'),
        )
        ?.then((ok) => ok && logic.openDay(TODAY_M, TODAY_D, 'Week')),
    repeatingWeek: logic.busy('repeat-week'),
    pickProgram: () => logic.nav({ screen: 'arsenal', arsenalView: 'programs', monthOpen: false }),
    coachOn: vendorOn('coach'),
    buildWithCoach: () => logic.s({ programBuild: { from: 'arsenal', step: 'wizard' } }),
    // The row at the top of today's Calendar: the streak, or "Your week in review" on Saturday and Sunday.
    calendarWeekRow: weekRow({
      weekday: todayDate.getDay(),
      streak,
      shieldUsedOn: streak > 0 && shieldUsedOn != null ? new Date(shieldUsedOn * 864e5).getUTCDay() : null,
      thisWeek: { done: weekBuckets[thisWeekIx]?.done ?? 0, planned: weekBuckets[thisWeekIx]?.planned ?? 0 },
      lastWeek: { done: weekBuckets[thisWeekIx - 1]?.done ?? 0, planned: weekBuckets[thisWeekIx - 1]?.planned ?? 0 },
    }),
    // Up to seven, and it says how many when there are fewer.
    ticksLabel: (() => {
      let n = 0;
      for (let back = 0; back <= 90 && n < 7; back++) {
        const dt = new Date(Y, TODAY_M, TODAY_D - back);
        if (plannedByDay[relM(dt) + '|' + dt.getDate()]) n++;
      }
      return n === 1 ? 'Last training day' : 'Last ' + (n || 7) + ' training days';
    })(),
    // A dot for each recent training day, as the calendar draws them: done, partly done, missed, and today still to do.
    streakTicks: (() => {
      const out: { day: string; num: number; dot: DayStatus; today: boolean; aria: string }[] = [];
      for (let back = 0; back <= 90 && out.length < 7; back++) {
        const dt = new Date(Y, TODAY_M, TODAY_D - back);
        const k = relM(dt) + '|' + dt.getDate();
        if (!plannedByDay[k]) continue;
        const list = entriesAt(relM(dt), dt.getDate());
        const someDone = list.some((av) => ['Done', 'Partly done'].includes(ctx.sessionStatus(relM(dt), dt.getDate(), av)));
        const shielded = shieldedDays.has(Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 864e5));
        const dot: DayStatus = dayComplete[k] ? 'done' : back === 0 ? 'planned' : someDone ? 'partly' : shielded ? 'shielded' : 'missed';
        out.unshift({
          day: dayAbbr(dt.getDay()),
          num: dt.getDate(),
          dot,
          today: back === 0,
          aria:
            DOWFULL[dt.getDay()] + ' ' + dt.getDate() + ': ' +
            (dot === 'done' ? 'done' : dot === 'partly' ? 'partly done' : dot === 'missed' ? 'missed' : dot === 'shielded' ? 'missed, shielded' : 'today, still to do'),
        });
      }
      return out;
    })(),
    chartRangeLabel: 'Last ' + weekBuckets.length + ' weeks',
    weekEmpty: selWeek.sessions.length === 0,
    weekSessions: selWeek.sessions
      .map((x) => ({
        day: DOW3[x.date.getDay()] + ' ' + x.date.getDate(),
        name: nameOf(x.av.name),
        warmup: !!x.av.warmup,
        stretch: !!x.av.stretch,
        yoga: !!x.av.yoga,
        // The same words as the calendar's legend: done, partly done, missed, in progress (today), planned.
        statusLabel: statusOf(x),
        // Done stands out in pink; planned is white on the tinted row; anything else grey.
        statusTone: (x.done ? 'accent' : statusOf(x) === 'Planned' ? 'quiet' : 'neutral') as 'accent' | 'quiet' | 'neutral',
        open: () =>
          logic.openSession(relM(x.date), x.date.getDate(), x.av.id),
      })),
    // This week's numbers are on the card above, so the caption only names a week picked on the chart.
    chartCaption: barSel === thisWeekIx ? '' :
      (barSel >= thisWeekIx - 1 ? weekName(barSel) + ' · ' + weekRange(selWeek) : weekName(barSel)) +
      ' · ' +
      (selWeek.planned ? selWeek.done + ' of ' + plural(selWeek.planned, 'session') + ' done' : 'nothing planned'),
    questsClearedLabel: questsClearedCount + ' of ' + questDayCount,
    questsClearedPct: questDayCount ? Math.round((questsClearedCount / questDayCount) * 100) : 0,
    questStats: Object.keys(questCounts)
      .sort((a, b) => questCounts[b] - questCounts[a])
      .slice(0, 5)
      .map((t, i) => [
        t,
        [
          'var(--color-accent)',
          'var(--color-periwinkle)',
          'var(--color-teal)',
          'var(--color-slate)',
          'var(--color-peach)',
        ][i],
        String(questCounts[t]),
      ])
      .map(([name, color, count], ix, arr) => ({
        name,
        count,
        color,
        last: ix === arr.length - 1,
      })),
    // All time, up to today: sessions still ahead don't count yet.
    allTimeStats: [
      { label: 'Sessions', value: String(completedSessions), unit: 'done' },
      { label: 'Longest streak', value: String(longest), unit: longest === 1 ? 'day' : 'days' },
      { label: 'Average', value: completedSessions ? allTimeAvg : '—', unit: 'a week' },
    ],
    allTimeLabel: 'All time',
    weeklyBars: weekBuckets
      .map((b) => b.done)
      .map((n, ix) => ({
        // The week's Sunday under each bar; "Now" for this week. The same words for screen readers.
        // Month over day, on two lines for every bar, so the bars stay level whatever width the chart has.
        week: ix === thisWeekIx ? 'Now' : MON3[weekBuckets[ix].start.getMonth()] + '\n' + weekBuckets[ix].start.getDate(),
        count: n,
        tip: weekName(ix) + ': ' + plural(n, 'session') + ' done',
        pick: () => logic.s({ barSel: ix }),
        on: ix === barSel,
        aria: (ix >= thisWeekIx - 1 ? weekName(ix) + ', ' + weekRange(weekBuckets[ix]) : weekName(ix)) + ': ' + plural(n, 'session') + ' done',
        // The bar's height, out of 96 px for the busiest week (at least a sliver).
        height: Math.max(
            4,
            Math.round(
              (n / Math.max(1, Math.max.apply(null, weekBuckets.map((b) => b.done).concat([1])))) * 96,
            ),
          ),
      })),
    // No entries yet: no bars at 0%, the card says what will show up instead.
    moodSplit: (Object.keys(moodCounts).length ? MOODS
      .map((name) => ({ name, color: MOOD_COLORS[name], pct: Math.round(((moodCounts[name] || 0) / moodTotal) * 100) }))
      .map(({ name, color, pct }) => ({
        name,
        pct: pct + '%',
        barPct: pct,
        color,
      })) : []),
    records: Object.keys(bestByEx)
      .sort((a, b) => bestByEx[b] - bestByEx[a])
      .slice(0, 4)
      .map((n) => [n, bestByEx[n] + ' lb', ''])
      .concat(longestHolds(ctx.holds ?? []).map((h) => [h.name, h.seconds + ' sec', '']))
      .concat(longestRide ? [['Longest ride', longestRide + ' mi', '']] : [])
      .concat(longestRun ? [['Longest run/walk', longestRun + ' mi', '']] : [])
      .map(([name, value, delta], ix, arr) => {
        // A lift opens its exercise page, with its History; a ride or run has no page.
        const id = ix < Math.min(4, Object.keys(bestByEx).length) + longestHolds(ctx.holds ?? []).length ? exerciseIdByName(name) : null;
        return {
          name,
          value,
          delta,
          last: ix === arr.length - 1,
          open: id ? () => logic.nav({ screen: 'exercise', exerciseId: id, historyAll: false }) : null,
        };
      }),
    // This week in one line: done, partly done and missed (days gone by), and to go (today on), with a bar of the same.
    ...(() => {
      const b = weekBuckets[thisWeekIx] || { planned: 0, done: 0, sessions: [], start: todayDate, end: todayDate };
      const count = (label) => b.sessions.filter((x) => statusOf(x) === label).length;
      const done = b.sessions.filter((x) => x.done).length;
      const partly = count('Partly done');
      const missed = count('Missed');
      const toGo = b.sessions.length - done - partly - missed;
      const pct = (n) => (b.sessions.length ? (n / b.sessions.length) * 100 : 0);
      return {
        // The dates kept together: on a narrow phone it wraps after the dot, not inside the range.
        wkEyebrow: 'This week · ' + weekRange(b).replace(/ /g, '\u00a0').replace(/–/g, '\u2060–\u2060'),
        wkParts: [
          { n: done, label: 'done' },
          ...(partly ? [{ n: partly, label: 'partly' }] : []),
          ...(missed ? [{ n: missed, label: 'missed' }] : []),
          { n: toGo, label: 'to go' },
        ],
        wkSegments: [
          { pct: pct(done), kind: 'done' as const },
          { pct: pct(partly), kind: 'partly' as const },
          { pct: pct(missed), kind: 'missed' as const },
        ].filter((x) => x.pct > 0),
      };
    })(),
    // The cards open what they sum up: the next session, this week and this month on the calendar, the Chronicle.
    openNext: () =>
      nextUp &&
      logic.openSession(nextUp.m, nextUp.d, nextUp.id, { seg: 'Day', monthOpen: false }),
    openWeek: () =>
      logic.openDay(TODAY_M, TODAY_D, 'Week'),
    openMonth: () =>
      logic.openDay(TODAY_M, TODAY_D, 'Month'),
    openChronicle: () => logic.nav({ screen: 'diaryList' }),
    // The numbers behind the check-in, on their own page (spec, How it works).
    goNumbers: () => logic.nav({ screen: 'numbers' }),
    // The weekly coach check-in: a change it suggests is saved like any other write (the plan reloads after). A swap
    // opens the next upcoming session with that exercise in Edit, with "Add exercise" open and the coach's pick
    // searched for, so the new one is a tap away (the old one is removed from its row as usual).
    coachSave: (write: () => Promise<unknown>) => logic.save(write),
    coachCanOpen: (exercise: string): boolean => !!coachNext(exercise),
    coachOpenExercise: (exercise: string, pick?: string | null): boolean => {
      const hit = coachNext(exercise);
      if (!hit) return false;
      logic.openSession(hit.m, hit.d, hit.av.id, { seg: 'Day', monthOpen: false });
      logic.nav({
        screen: 'edit',
        editing: true,
        creating: false,
        editKey: hit.m + '-' + hit.d,
        editId: hit.av.id,
        ...(pick ? { addOpen: true, addMode: 'lib', pickQ: pick, pickAll: true, addNote: null } : {}),
      });
      return true;
    },
    hasNext: !!nextUp,
    noNext: !nextUp,
    nextName: nextUp && nextUp.name,
    nextMeta: nextUp && nextUp.meta2,
    nextSvg: nextUp ? iconSvg(nextUp.icon, nextUp.iconColor) : null,
    questsDoneLabel: (function () {
      let t = 0,
        d = 0;
      for (let i = 0; i < 7; i++) {
        const dt = new Date(Y, TODAY_M, TODAY_D - todayDate.getDay() + i);
        // Counted by day, like the list of quests below it.
        const list = entriesAt(relM(dt), dt.getDate());
        if (!list.length) continue;
        t++;
        if (list.every(isDoneEntry)) d++;
      }
      return d + ' of ' + t + ' cleared';
    })(),
    weekQuests: (function () {
      const out: {
        day: string;
        name: string;
        done: boolean;
        open: () => void;
        aria: string;
        last?: boolean;
      }[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(Y, TODAY_M, TODAY_D - todayDate.getDay() + i);
        const dm = d.getDate();
        // One quest per day: cleared once every workout that day is done.
        const list = entriesAt(relM(d), dm);
        if (!list.length) continue;
        const isDone = list.every(isDoneEntry);
        const q = questSeed(dm, relM(d));
        out.push({
          day: DOW3[d.getDay()].slice(0, 3),
          // Named by its title, as on Profile; once cleared, the tick says so (the row stays one line, like the rest).
          name: q.title,
          done: isDone,
          open: () => logic.openDay(relM(d), dm),
          aria: DOWFULL[d.getDay()] + ': ' + q.title + (isDone ? ', cleared' : ''),
        });
      }
      // A line between quests, not under the last one (days without a quest are skipped, so it isn't always Saturday).
      if (out.length) out[out.length - 1].last = true;
      return out;
    })(),
    // The date. The week's own card says how it's going.
    summarySub: DOWFULL[todayDate.getDay()] + ', ' + MONTHS[TODAY_M] + ' ' + TODAY_D,
    // The chart's sessions for a week show once one is picked: this week's are on its own card already.
    barPicked: st.barSel != null,
  };
}
