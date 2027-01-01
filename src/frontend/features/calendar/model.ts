import type { DayStatus } from '@moonshot/design-system/status-dot';
import { STATUS_NAMES } from '@/frontend/components/statusNames';
import { DOW1, DOW3, DOWFULL, MON3, MONTHS } from '@moonshot/core/constants';
import { fromIso, isoMonthDay, isoOf, mod12, monDay, monthPatch, noticePatch, plural, shortDay, longDay } from '@/frontend/shared/helpers';
import { PUSH_WEEKS } from '@moonshot/core/programs';
import { weekPushPlan } from '@moonshot/core/weekPush';
import * as db from '@/frontend/data/plannerData';
import { shortDate, type PlanDraft } from '@moonshot/core/planDraft';
import { appliedText, planIn, type Plan, type Suggestion } from '@moonshot/core/coach/checkIn';
import { datesTitle, stepUnit, weekPrograms, weekRange, type CalendarView } from './header';
import type { Ctx } from '../planner/store/types';

// Calendar screen: the dates row, day strip, week list and month grid.
/** A week's range, for the week holding `d`: "Oct 4 – 10", or "Sep 28 – Oct 4" across months. */
const weekOf = (d: Date) => weekRange(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()));

export function calendarVals(ctx: Ctx) {
  const {
    logic,
    weekRows,
    monthCells,
    narrow,
    st,
    monthDays,
    actFor,
    selDay,
    Y,
    mi,
    days,
    selDate,
    weekLabel,
    weekStart,
    todayDate,
    TODAY_D,
    isCurMonth,
    todayActs,
    nameOf,
    isDoneEntry,
    TODAY_M,
    metaFor,
    relM,
    shownYOff,
  } = ctx;
  // Another year than this one says which, wherever the month is named.
  const shownYear = Y + shownYOff;
  const monthTitle = MONTHS[mod12(mi)] + (shownYOff ? ' ' + shownYear : '');
  const firstRun = logic.model.workouts.length === 0 && logic.model.entries.length === 0;
  const shownMonth = logic.model.entries.filter((x) => x.m === mi).map((x) => x.av);
  // The dates row's arrows: a day, a week or a month at a time. Each says where it landed, since the whole view
  // changes under a screen reader.
  const step = (by: number) => {
    if (st.seg === 'Month') {
      const m = mi + by;
      return logic.s({ ...monthPatch(m), day: 1, announce: MONTHS[mod12(m)] + ' ' + (Y + Math.floor(m / 12)) });
    }
    const d = new Date(Y, mi, selDay + by * (st.seg === 'Week' ? 7 : 1));
    logic.s({ ...monthPatch(relM(d)), day: d.getDate(), entryId: null, announce: st.seg === 'Week' ? 'Week of ' + weekOf(d) : longDay(d) });
  };
  return {
    // A week with nothing planned shows its empty state alone, without a line of rest days above it.
    weekRows: weekRows.some((r) => r.hasRow) ? weekRows : [],
    monthCells,
    calendarView: st.seg,
    setCalendarView: (seg) => logic.s({ seg }),
    // Nothing planned this month: "— nothing planned yet", like Profile's weekly average, not "0 of 0 done".
    monthDone: monthDays.length ? String(monthDays.filter((x) => x.done).length) : '—',
    monthDoneUnit: monthDays.length ? 'of ' + monthDays.length + ' done' : 'nothing planned yet',
    // The Month view's tile counts the month on screen (the values above are always this month, for Progress).
    monthEmpty: shownMonth.length === 0,
    shownMonthDone: shownMonth.length ? String(shownMonth.filter(isDoneEntry).length) : '—',
    shownMonthDoneUnit: shownMonth.length ? 'of ' + shownMonth.length + ' done in ' + MONTHS[mod12(mi)] : 'nothing planned yet',
    dowLabels: DOW1,
    // A new account can start from a built-in program instead of building a first workout.
    goPrograms: () => logic.nav({ screen: 'arsenal', arsenalView: 'programs', monthOpen: false }),
    showDay: st.seg === 'Day',
    showWeek: st.seg === 'Week',
    showMonth: st.seg === 'Month',
    isRest: st.seg === 'Day' && !actFor(selDay) && !firstRun,
    // A brand-new account (no saved workouts, nothing planned) gets a welcome on the Day view, not a rest day.
    firstRun: st.seg === 'Day' && firstRun,
    hasWorkout: st.seg === 'Day' && !!actFor(selDay),
    // "No quest today" is only true when today is actually the day on screen — otherwise it needs to say which day.
    restDayPhrase:
      mi === TODAY_M && selDay === TODAY_D
        ? 'today'
        : 'on ' + shortDay(selDate) + (shownYOff ? ', ' + shownYear : ''),
    monthName: monthTitle,
    monthYear: MONTHS[mod12(mi)] + ' ' + shownYear,
    // The dates row (spec: Where you find it): the day, week or month shown as the title, arrows that step by it,
    // and, away from today, the title takes you back.
    datesTitle: datesTitle(st.seg as CalendarView, selDate, Y),
    datesStep: stepUnit(st.seg as CalendarView),
    prevStep: () => step(-1),
    nextStep: () => step(1),
    awayFromToday: !(mi === TODAY_M && selDay === TODAY_D),
    goToday: () => logic.s({ ...monthPatch(TODAY_M), day: TODAY_D, announce: datesTitle(st.seg as CalendarView, todayDate, Y) }),
    // A plan from Claude, added once the person has looked it over. The calendar then opens on its first day.
    addPlanDraft: (draft: PlanDraft) => {
      const w = draft.plan.workouts;
      const first = w[0].date;
      const at = isoMonthDay(first, Y);
      return logic.saveOnce('plan-draft', () => db.addPlanDraft(draft, logic.model!), {
        ...monthPatch(at.m),
        day: at.d,
        ...noticePatch(`Your new program is on the calendar: ${plural(w.length, 'workout')}, starting ${shortDate(first)}.`, 'day'),
      });
    },
    addingPlan: logic.busy('plan-draft'),
    // A change from an assistant (docs/specs/assistant-plans.md rules 49 to 52): what it would do to the plan as it is
    // now, worked out as the coach's Make this change works it out, and saving it the same way.
    assistantChangePlan: (s: Suggestion): Plan =>
      logic.model ? planIn(logic.model, s, isoOf(new Date())) : { kind: 'none', why: 'Your plan is still loading.', short: 'Still loading' },
    applyAssistantChange: (draft: PlanDraft, s: Suggestion, p: Plan) => {
      if (p.kind === 'none') return;
      const today = isoOf(new Date());
      return logic.saveOnce('plan-draft', async () => {
        if (p.kind === 'exercise') await db.patchSessions(p.exercise, p.plan, today);
        else if (p.kind === 'add') await db.addToSessions(p.exercise, p.entryIds, today);
        else await db.moveSession(p.entryId, p.to);
        await db.decidePlanDraft(draft.id, 'added');
      }, noticePatch(appliedText(s.kind, p, shortDate) + '.', 'day'));
    },
    // Keyboard movement in the month grid: arrows by day and week, Home and End to the ends of the week,
    // PageUp and PageDown by month. The selected day is the grid's only tab stop, so focus follows it.
    monthKeyDown: (e) => {
      const cur = new Date(Y, mi, selDay);
      let to: Date | null = null;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step) to = new Date(Y, mi, selDay + step);
      else if (e.key === 'Home') to = new Date(Y, mi, selDay - cur.getDay());
      else if (e.key === 'End') to = new Date(Y, mi, selDay + (6 - cur.getDay()));
      else if (e.key === 'PageUp' || e.key === 'PageDown') {
        const m = mi + (e.key === 'PageUp' ? -1 : 1);
        to = new Date(Y, m, Math.min(selDay, new Date(Y, m + 1, 0).getDate()));
      }
      if (!to) return;
      e.preventDefault();
      logic.s({ ...monthPatch(relM(to)), day: to.getDate() });
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-month-day="' + to.getDate() + '"]')?.focus());
    },
    // A step says where it landed, since the whole view changes under a screen reader: the day on the Day view, the
    // week on the Week view.
    prevWeek: () => {
      const d = new Date(Y, mi, selDay - 7);
      logic.s({ ...monthPatch(relM(d)), day: d.getDate(), announce: st.seg === 'Week' ? 'Week of ' + weekOf(d) : longDay(d) });
    },
    nextWeek: () => {
      const d = new Date(Y, mi, selDay + 7);
      logic.s({ ...monthPatch(relM(d)), day: d.getDate(), announce: st.seg === 'Week' ? 'Week of ' + weekOf(d) : longDay(d) });
    },
    // Each program in the week, named once above its days (rule 15).
    weekPrograms: weekPrograms(weekRows),
    // Month view's arrows are named for where they go ("Aug", "Oct"), with the year when it changes.
    prevMonthShort: MON3[mod12(mi - 1)] + (Math.floor((mi - 1) / 12) !== shownYOff ? ' ' + (Y + Math.floor((mi - 1) / 12)) : ''),
    nextMonthShort: MON3[mod12(mi + 1)] + (Math.floor((mi + 1) / 12) !== shownYOff ? ' ' + (Y + Math.floor((mi + 1) / 12)) : ''),
    prevMonthName: MONTHS[mod12(mi - 1)] + ' ' + (Y + Math.floor((mi - 1) / 12)),
    nextMonthName: MONTHS[mod12(mi + 1)] + ' ' + (Y + Math.floor((mi + 1) / 12)),
    // A month's arrows say the month they landed on: the heading is only for screen readers and isn't focused.
    prevMonth: () => logic.s({ ...monthPatch(mi - 1), day: 1, announce: MONTHS[mod12(mi - 1)] + ' ' + (Y + Math.floor((mi - 1) / 12)) }),
    nextMonth: () => logic.s({ ...monthPatch(mi + 1), day: 1, announce: MONTHS[mod12(mi + 1)] + ' ' + (Y + Math.floor((mi + 1) / 12)) }),
    days,
    dayName: DOWFULL[selDate.getDay()],
    shortDate: monDay(selDate),
    weekLabel,
    // The week on screen as a new program: one block of 4 weeks with its workouts on their days, opened to edit.
    saveWeek: logic.model.programsReady
      ? () =>
          logic.saveOnce(
            'program',
            () => db.createProgramFrom('Week of ' + weekLabel, '', [{ name: 'Block 1', weeks: 4, workouts: db.weekBlock(logic.model, weekStart) }]),
            (id: string) => ({ screen: 'programEdit', programId: id, ...noticePatch('Saved as a program. Name it, set its weeks, and start it from its page.', 'programEdit') }),
          )
      : null,
    savingWeek: logic.busy('program'),
    ...weekPushVals(ctx),
    hasRows: weekRows.some((r) => r.hasRow),
    noRows: !weekRows.some((r) => r.hasRow),
    // Only what's true: a day with a session gets a quest.
    emptyWeekNote: 'No sessions scheduled this week. Add one and that day gets a quest. The editor lets you pick any day.',
    weekAllDone: weekRows.some((r) => r.hasRow) && weekRows.filter((r) => r.hasRow).every((r) => r.done),
    // "See your week" under Week sealed opens Progress, which is about the week today is in, so only that week has it.
    sealedIsThisWeek: (() => {
      const back = Math.round((new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate()).getTime() - weekStart.getTime()) / 864e5);
      return back >= 0 && back < 7;
    })(),
    weekDoneNote: (weekRows.filter((r) => r.hasRow).length === 1 ? 'Its one session done.' : 'All ' + weekRows.filter((r) => r.hasRow).length + ' sessions done.') + ' Every quest this week is cleared.',
    todayLabel: 'TODAY · ' + DOW3[todayDate.getDay()] + ' ' + TODAY_D,
    hasToday: isCurMonth && todayActs.length > 0,
    todayCards: todayActs.map((a) => ({
      name: nameOf(a.name),
      // Its name with pauses, where the tag, title and detail would run together.
      aria: [nameOf(a.name), a.warmup ? 'warm-up' : a.stretch ? 'stretch' : a.yoga ? 'yoga' : '', metaFor(a)].filter(Boolean).join(', '),
      warmup: !!a.warmup,
      stretch: !!a.stretch,
      yoga: !!a.yoga,
      meta: metaFor(a),
      open: () =>
        logic.openSession(TODAY_M, TODAY_D, a.id),
    })),
  };
}

/** "Thu, Dec 24": a day as the push sheet and its notice say it. */
const dayText = (iso: string) => {
  const d = fromIso(iso);
  return DOW3[d.getDay()].charAt(0) + DOW3[d.getDay()].slice(1).toLowerCase() + ', ' + monDay(d);
};

/**
 * Push this week back (docs/specs/calendar.md, rules 16a–16e): the link beside Save as program, on this week or one
 * ahead with a workout still to do, and its sheet.
 */
function weekPushVals(ctx: Ctx) {
  const { logic, st, weekStart, todayDate, isDoneEntry } = ctx;
  const startIso = isoOf(weekStart);
  const todayIso = isoOf(todayDate);
  const endIso = isoOf(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6));
  const entries = logic.model.entries
    .filter((e) => e.iso >= startIso && e.iso <= endIso)
    .map((e) => ({ id: e.av.id, iso: e.iso, name: e.av.name, done: isDoneEntry(e.av), runId: e.av.program?.runId || null, repeat: !!e.av.series }));
  // Not a week gone by, and something in it still to do.
  const can = endIso >= todayIso && entries.some((e) => !e.done);
  const pushSt = st.weekPush || null;
  const weeks = Math.min(PUSH_WEEKS.max, Math.max(PUSH_WEEKS.min, pushSt?.weeks || 1));
  const weeksText = weeks === 1 ? 'a week' : plural(weeks, 'week');
  const plan = weekPushPlan(entries, startIso, weeks);
  const runs = plan.runs.map((r) => logic.model.programRuns.find((x) => x.id === r.runId)).filter(Boolean) as { id: string; name: string; end: string }[];
  const setWeeks = (n: number) => logic.s({ weekPush: { weeks: Math.min(PUSH_WEEKS.max, Math.max(PUSH_WEEKS.min, n)) } });
  const count = plan.moves.length;
  const save = () =>
    logic.saveOnce('weekPush', () => db.pushWeek(plan, weeks), (r: db.WeekPushed) => {
      if (!r.count && !r.skipped.length) return { weekPush: null, ...noticePatch('Nothing this week is left to push, so nothing moved.', 'day') };
      const next = r.first ? plan.moves.find((m) => m.to === r.first) : null;
      const text = 'This week is ' + weeksText + ' later now.' + (next ? ' Next up: ' + next.name + ' on ' + dayText(next.to) + '.' : '');
      return {
        weekPush: null,
        ...noticePatch(text, 'day'),
        // Undo puts everything back where it was.
        notice: { text, screen: 'day' as const, undo: () => logic.saveOnce('weekPush', () => db.undoWeekPush(r, weeks), noticePatch('This week is back on its days.', 'day')) },
      };
    });
  return {
    pushWeek: can && logic.model.programsReady ? () => logic.s({ weekPush: { weeks: 1 } }) : null,
    weekPushSheet: pushSt
      ? {
          open: true,
          weeks: String(weeks),
          weeksUnit: weeks === 1 ? 'week' : 'weeks',
          setWeeksText: (t: string) => (/^[1-4]$/.test(t) ? setWeeks(Number(t)) : undefined),
          fewerWeeks: () => setWeeks(weeks - 1),
          moreWeeks: () => setWeeks(weeks + 1),
          saveLabel: 'Push back ' + weeksText,
          moves: plan.moves.map((m) => ({ key: m.id, name: m.name, from: dayText(m.from), to: dayText(m.to) })),
          summary: count ? plural(count, 'workout') + (count === 1 ? ' moves ' : ' move ') + weeksText + ' later.' : 'Nothing to move this week.',
          programs: runs.map((r) => {
            const e = fromIso(r.end);
            const end = isoOf(new Date(e.getFullYear(), e.getMonth(), e.getDate() + weeks * 7));
            return '“' + r.name + '” moves its later weeks too, so it ends ' + dayText(end) + ' instead of ' + monDay(e) + '.';
          }),
          skips: plan.skips.length
            ? plan.skips.map((x) => x.name + ' on ' + dayText(x.iso)).join(' and ') + (plan.skips.length === 1 ? ' repeats every week, so this week’s is skipped.' : ' repeat every week, so this week’s are skipped.')
            : '',
          canSave: count > 0 || plan.skips.length > 0,
          busy: logic.busy('weekPush'),
          cancel: () => logic.s({ weekPush: null }),
          save: () => (count || plan.skips.length ? save() : logic.s({ announce: 'Nothing to move this week.' })),
        }
      : null,
  };
}
