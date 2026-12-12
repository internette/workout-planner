import { typeLabelOf } from '@/frontend/components/KindTag';
import { DOW1, DOW3, MON3, MONTHS, ACCENT } from '@/frontend/shared/constants';
import { longDay, mod12, monthPatch, newWorkoutPatch } from '@/frontend/shared/helpers';
import { iconSvg, typeIcon } from '@/frontend/shared/icons';
import { programPlace } from '@/frontend/shared/programs';
import type { EntriesCtx } from '../planner/store/types';
import type { DayStatus } from '@moonshot/design-system/status-dot';
import type { Entry } from '@/frontend/data/plannerData';
import { shieldsFromPlan } from '@/frontend/features/streak/shields';

// The selected month, week and day, plus the week list and month grid.
export function calendarStage(ctx: EntriesCtx) {
  const { logic, st, Y, TODAY_M, seedAt, entriesAt, TK, relM, isDoneEntry, TODAY_D, nameOf, metaFor, doneCountAt, instList, actualMinutes } = ctx;
  // The month on screen, counted from January of this year (so it can run into next year, or back into last).
  const mi = MONTHS.indexOf(st.month) + 12 * (st.yOff || 0);
  const dim = new Date(Y, mi + 1, 0).getDate();
  const selDay = Math.min(st.day, dim);
  const isCurMonth = mi === TODAY_M;
  const actFor = (d) => seedAt(mi, d);
  const listForDate = (d) => entriesAt(relM(d), d.getDate());
  // The days a streak shield covers (one a week), by day number. A missed day that's shielded shows a shield, not a miss.
  const dayN = (m: number, d: number) => Math.round(Date.UTC(Y, m, d) / 864e5);
  const shieldedDays = shieldsFromPlan(logic.model, Y, dayN(TODAY_M, TODAY_D), isDoneEntry);
  const shieldedOn = (m: number, d: number) => shieldedDays.has(dayN(m, d));
  // A day's marker sums up all of its workouts: done once every one is, missed once it is past and any one isn't.
  const allDone = (list) => list.length > 0 && list.every(isDoneEntry);
  const workoutsWord = (list) => (list.length > 1 ? list.length + ' workouts, ' : '');
  // A past day that isn't all done but where something was — a workout of several, an exercise, a finished session —
  // is "partly done" (a half moon), not "missed". Today keeps its planned marker until it's over.
  const someDone = (av: Entry) => isDoneEntry(av) || (!av.ride && doneCountAt(av) > 0) || actualMinutes(av) > 0;
  const partly = (list) => list.length > 0 && !allDone(list) && list.some(someDone);
  const partText = (list) =>
    list.length > 1
      ? list.filter(isDoneEntry).length + ' of ' + list.length + ' workouts done'
      : doneCountAt(list[0]) + ' of ' + instList(list[0].exKey, list[0].id).length + ' exercises done';
  const selDate = new Date(Y, mi, selDay);
  const wkStart = new Date(Y, mi, selDay - selDate.getDay());
  const cells: Date[] = [];
  for (let i = 0; i < 7; i++) cells.push(new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate() + i));
  const wkEnd = cells[6];
  const stamp = (d) => MON3[d.getMonth()] + ' ' + d.getDate();
  const weekLabel =
    wkStart.getMonth() === wkEnd.getMonth()
      ? MON3[wkStart.getMonth()] + ' ' + wkStart.getDate() + ' – ' + wkEnd.getDate()
      : stamp(wkStart) + ' – ' + stamp(wkEnd);
  const spansMonths = cells[0].getMonth() !== cells[6].getMonth();
  // Per day: letter, date, has a session, in the month shown, its month, done, missed, its sessions, partly done.
  const dayDefs: [string, number, boolean, boolean, number, boolean, boolean, Entry[], boolean][] = cells.map((d) => {
    const list = listForDate(d);
    const past = relM(d) * 100 + d.getDate() < TK;
    const done = allDone(list);
    const part = past && partly(list);
    return [DOW1[d.getDay()], d.getDate(), list.length > 0, relM(d) === mi, relM(d), done, list.length > 0 && !done && past && !part, list, part];
  });
  const days = dayDefs.map(([letter, num, dot, same, cellMonth, done, miss, list, part]) => {
    const on = selDay === num && same;
    const shield = miss && shieldedOn(cellMonth, num);
    return {
      letter,
      num,
      selected: on,
      pick: () => logic.s({ ...monthPatch(cellMonth), day: num, monthOpen: false, entryId: null }),
      // A week across two months says the new one once, above its 1st, rather than a month under every day. It sits
      // above the strip, so it takes no row of its own.
      mon: spansMonths && num === 1 ? MON3[mod12(cellMonth)].toUpperCase() : '',
      showMon: spansMonths && num === 1,
      aria:
        longDay(new Date(Y, cellMonth, num)) +
        ' — ' +
        (!dot ? 'rest day' : workoutsWord(list) + (done ? 'completed' : part ? 'partly done, ' + partText(list) : shield ? 'missed, shielded' : miss ? 'missed' : 'planned')),
      isToday: cellMonth === TODAY_M && num === TODAY_D ? ('date' as const) : false,
      inMonth: same,
      dot: (!dot ? 'rest' : done ? 'done' : part ? 'partly' : shield ? 'shielded' : miss ? 'missed' : 'planned') as DayStatus,
    };
  });
  const shownYOff = Math.floor(mi / 12);
  // The picker's year arrows only browse: the calendar stays put until a month is picked.
  const pickYOff = st.pickYOff == null ? shownYOff : st.pickYOff;
  const months = MONTHS.map((name, k) => {
    const current = st.month === name && pickYOff === shownYOff;
    // The month that has today in it, so it can be found again from anywhere.
    const now = k === TODAY_M && pickYOff === 0;
    return {
      name: name + (pickYOff ? ' ' + (Y + pickYOff) : '') + (now ? ', this month' : ''),
      current,
      short: MON3[k],
      pick: () => logic.s({ month: name, yOff: pickYOff, pickYOff: null, monthOpen: false, day: now ? TODAY_D : 1 }),
      now,
    };
  });
  // One row per workout. A day with several shows its date once, above the first.
  const dayRows = cells.flatMap<any>((d) => {
    const list = listForDate(d);
    if (!list.length) {
      const today0 = relM(d) === TODAY_M && d.getDate() === TODAY_D;
      const lab =
        DOW3[d.getDay()] +
        ' ' +
        (relM(d) === mi ? '' : MON3[d.getMonth()].toUpperCase() + ' ') +
        d.getDate() +
        (today0 ? ' · TODAY' : '');
      return [{
        label: lab,
        isRest: true,
        hasRow: false,
        done: false,
        // The day's label above it, as an eyebrow: pink on today.
        showLabel: true,
        labelTone: today0 ? 'accent' : 'muted',
        today: today0,
        dayLabel: DOW3[d.getDay()] + ' ' + d.getDate(),
        // Today or ahead: "Add" puts a workout on that day, with the same picker as the Day view's Add workout.
        past: relM(d) * 100 + d.getDate() < TK,
        add:
          relM(d) * 100 + d.getDate() < TK
            ? null
            : () =>
                logic.nav(
                  newWorkoutPatch({ newFrom: 'calendar', schedule: true, arsenalPick: null, ...monthPatch(relM(d)), day: d.getDate() }),
                ),
        addAria: 'Add workout on ' + longDay(d),
      }];
    }
    return list.map((a, ix) => weekRow(d, a, ix));
  });
  // Rest days gone by, back to back, share one line ("THU 15 – SAT 17"); today and the days ahead each keep their own,
  // with its "Add".
  const weekRows = dayRows.reduce<any[]>((rows, r) => {
    const last = rows[rows.length - 1];
    if (r.isRest && r.past && last?.isRest && last.past) {
      // Each end as its own line says it, so a day from the other month keeps its month ("SUN NOV 29 – TUE 1").
      const first = last.first ?? last.label;
      last.label = first + ' – ' + r.label;
      last.first = first;
      last.days = (last.days ?? 1) + 1;
    } else rows.push({ ...r });
    return rows;
  }, []);
  function weekRow(d, a, ix) {
    // By the date, not the session's status: a finished session today is still today's.
    const today = relM(d) === TODAY_M && d.getDate() === TODAY_D;
    const past = relM(d) * 100 + d.getDate() < TK;
    const part = past && partly([a]);
    const label =
      DOW3[d.getDay()] +
      ' ' +
      (relM(d) === mi ? '' : MON3[d.getMonth()].toUpperCase() + ' ') +
      d.getDate() +
      (today ? ' · TODAY' : '');
    return {
      label,
      hasRow: true,
      isRest: false,
      name: nameOf(a.name),
      warmup: !!a.warmup,
      stretch: !!a.stretch,
      yoga: !!a.yoga,
      done: isDoneEntry(a),
      // Put there by a program: its name above, and where in it before the rest.
      program: a.program ? a.program.name : '',
      typeLabel: typeLabelOf(a),
      meta: (a.program ? programPlace(a.program) + ' · ' : '') + metaFor(a),
      // The icon and color chosen for the workout, as on the Day view's cards.
      icoSvg: iconSvg(a.icon || typeIcon(a.ride), a.iconColor || undefined),
      open: () =>
        logic.openSession(relM(d), d.getDate(), a.id),
      // Its name says everything the row shows: the program and where in it, the kind, the meta line and the status.
      aria: [
        label.replace(' · ', ', ') + ': ' + a.name,
        a.program ? a.program.name + ', ' + programPlace(a.program) : '',
        typeLabelOf(a),
        metaFor(a),
        isDoneEntry(a) ? 'completed' : part ? 'partly done' : past ? 'missed' : 'planned',
      ]
        .filter(Boolean)
        .join(', '),
      dot: (isDoneEntry(a) ? 'done' : part ? 'partly' : past ? 'missed' : 'planned') as DayStatus,
      // Only the day's first row carries its label.
      showLabel: ix === 0,
      labelTone: label.indexOf('TODAY') > -1 ? 'accent' : 'muted',
    };
  }
  const lead = new Date(Y, mi, 1).getDay();
  const rows = Math.ceil((lead + dim) / 7);
  const monthCells: {
    blank?: boolean;
    label: string;
    day?: number;
    tabStop?: number;
    selected?: boolean;
    pick?: () => void;
    aria?: string;
    isToday?: 'date' | false;
    // How the day is drawn: selected, missed, planned (something on it), or a rest day; and today's ring.
    tone?: 'selected' | 'missed' | 'planned' | 'rest';
    today?: boolean;
    has?: boolean;
    dot?: DayStatus;
  }[] = [];
  for (let i = 0; i < rows * 7; i++) {
    const d = i - lead + 1;
    if (d < 1 || d > dim) {
      // Padding before the 1st and after the last day: shown as empty space, not as a control.
      monthCells.push({ blank: true, label: '' });
      continue;
    }
    const list = entriesAt(mi, d);
    // The day as a whole: today, done once every workout on it is, else planned (missed or partly done if past).
    const a = !list.length ? null : mi === TODAY_M && d === TODAY_D ? 't' : allDone(list) ? 'c' : 'p';
    const today = a === 't';
    const sel = d === selDay;
    const part = !!a && a !== 'c' && a !== 't' && mi * 100 + d < TK && partly(list);
    const missed = !!a && a !== 'c' && a !== 't' && mi * 100 + d < TK && !part;
    const shield = missed && shieldedOn(mi, d);
    monthCells.push({
      label: String(d),
      day: d,
      // One tab stop for the whole grid: the selected day. Arrow keys move between days.
      tabStop: sel ? 0 : -1,
      selected: sel,
      // A click means "go look at that day" — unlike arrow-key browsing of the grid, which only moves
      // the selection so exploring the month doesn't keep bouncing you over to Day view.
      // Focus follows to the Day view's heading, rather than being left on the grid that's gone.
      pick: () => {
        logic.s({ day: d, seg: 'Day', entryId: null });
        requestAnimationFrame(() => {
          const h = document.querySelector<HTMLElement>('main h1');
          if (!h) return;
          if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
          h.focus();
        });
      },
      tone: sel ? 'selected' : missed ? 'missed' : a ? 'planned' : 'rest',
      today,
      has: !!a,
      aria: d
        ? longDay(new Date(Y, mi, d)) +
          ' — ' +
          (a ? workoutsWord(list) : '') +
          (a === 'c' ? 'completed' : part ? 'partly done, ' + partText(list) : shield ? 'missed, shielded' : missed ? 'missed' : a ? 'planned' : 'rest day') +
          (today ? ', today' : '')
        : '',
      isToday: today ? ('date' as const) : false,
      dot: (part ? 'partly' : a === 'c' ? 'done' : shield ? 'shielded' : missed ? 'missed' : a ? 'planned' : 'rest') as DayStatus,
    });
  }
  return {
    listForDate,
    shieldedDays,
    dayEntries: entriesAt(mi, selDay),
    mi,
    selDay,
    actFor,
    weekRows,
    monthCells,
    months,
    pickYOff,
    days,
    selDate,
    weekStart: wkStart,
    weekLabel,
    isCurMonth,
    shownYOff,
  };
}
