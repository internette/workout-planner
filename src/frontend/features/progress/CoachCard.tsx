'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { Card } from '@moonshot/design-system/card';
import { Check, ChevronDown, Moon } from '@moonshot/design-system/icons';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { isoOf } from '@/frontend/shared/helpers';
import * as db from '@/frontend/data/plannerData';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { LighterWeekSheet, undoLighter, type LighterApplied } from '@/frontend/features/coach/LighterWeekSheet';
import { lighterOn, nextWeek, rangeText, writeLighter } from '@/frontend/shared/lighterWeek';
import { arrangeSuggestions } from '@/frontend/features/progress/coachDone';

// Progress: the weekly coach check-in. Claude looks over the last four weeks and suggests what to change; the server
// (/api/coach) keeps each week's check-in, so opening Progress again shows it without asking Claude again. When the
// coach is off, not set up, or for someone it isn't turned on for, the card isn't shown at all.
// Make this change opens a sheet with the before and after (each week's, when the plan steps up week by week, as
// every week moves by the same step) and which upcoming workouts it changes; one more tap saves
// it, and Undo puts them back (kept with the check-in on this device, so it lasts the week). Each suggestion's change
// is worked out when the card shows, so a button is only offered where it does something. A swap opens the next
// workout with that exercise in Edit, with the coach's pick searched for. A lighter week opens LighterWeekSheet.

type Kind = 'heavier' | 'lighter' | 'more_reps' | 'longer_hold' | 'move_day' | 'swap' | 'add' | 'lighter_week' | 'keep';
type Change = {
  weight_lb: number | null;
  reps: number | null;
  sets: number | null;
  hold_seconds: number | null;
  from_date: string | null;
  to_date: string | null;
  new_exercise: string | null;
};
type Suggestion = { kind: Kind; workout: string | null; exercise: string | null; text: string; change?: Change };
type CheckIn = { headline: string; summary: string; suggestions: Suggestion[]; createdAt: string; weekStart: string };
type Reply = { state: string; left?: number; checkIn?: CheckIn | null };

const KINDS: Record<Kind, { label: string; color: string }> = {
  heavier: { label: 'Go heavier', color: 'var(--color-accent-deep)' },
  lighter: { label: 'Go lighter', color: 'var(--color-accent-deep)' },
  more_reps: { label: 'More reps', color: 'var(--color-accent-deep)' },
  longer_hold: { label: 'Longer hold', color: 'var(--color-teal-deep)' },
  move_day: { label: 'Move a day', color: 'var(--color-periwinkle-deep)' },
  swap: { label: 'Swap an exercise', color: 'var(--color-periwinkle-deep)' },
  add: { label: 'Add an exercise', color: 'var(--color-teal-deep)' },
  lighter_week: { label: 'Lighter week', color: 'var(--color-periwinkle-deep)' },
  keep: { label: 'Keep it', color: 'var(--color-gold-deep)' },
};

// The suggestions Make this change can save; a swap opens the workout instead.
const CHANGES: Kind[] = ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day', 'add'];

const SEEN_KEY = 'moonshot.coach.seen';

const PROBLEMS: Record<string, string> = {
  limit: 'You’ve used today’s coach requests. Try again tomorrow.',
  refused: 'The coach couldn’t write this one. Try again later.',
  busy: 'The coach is busy right now. Try again in a minute.',
  error: 'The coach didn’t answer. Try again in a moment.',
};

// Suggestions set aside with Not now, per week, on this device only.
const hiddenKey = (weekStart: string) => 'moonshot.coach.hidden.' + weekStart;
export function readHidden(weekStart: string): number[] {
  try {
    const raw = localStorage.getItem(hiddenKey(weekStart));
    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}
function writeHidden(weekStart: string, hidden: number[]) {
  try {
    localStorage.setItem(hiddenKey(weekStart), JSON.stringify(hidden));
  } catch {
    /* private mode: it just won't be remembered */
  }
}

const checkedOn = (iso: string) => {
  const dt = new Date(iso);
  return isNaN(dt.getTime()) ? '' : 'Checked in ' + dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

// What Make this change will do, worked out from the upcoming workouts before anything is saved. An exercise change
// moves every upcoming session by the same step, measured from the next one: a plan that rises week by week keeps
// rising (40, 45, 50 with "go to 45" becomes 45, 50, 55), so no later week ever goes the wrong way. `steps` lists each
// run of sessions with the same before and after, in date order, for the sheet.
type Step = { from: string; to: string; before: string; after: string };
type Plan =
  | { kind: 'exercise'; exercise: string; before: string; after: string; by: string; steps: Step[]; plan: { entryId: string; patch: db.ExercisePatch }[]; undo: { entryId: string; patch: db.ExercisePatch }[]; count: number; dates: string[]; workouts: string[] }
  | { kind: 'move'; workout: string; entryId: string; from: string; to: string }
  | { kind: 'add'; workout: string; exercise: db.Exercise; before: string; after: string; entryIds: string[]; dates: string[] }
  // `done`: the plan already does what the suggestion says (or there's nothing left to move), so it leaves the card.
  | { kind: 'none'; why: string; short: string; done?: boolean };

const setsOf = (text: string) => {
  const h = text.match(/^(\d+)\s*[×x]\s*(\d+)\s*sec/i);
  if (h) return { sets: Number(h[1]), reps: null as number | null, hold: Number(h[2]) as number | null };
  const m = text.match(/^(\d+)\s*[×x]\s*(\d+)/);
  return m ? { sets: Number(m[1]), reps: Number(m[2]) as number | null, hold: null as number | null } : null;
};
const lbOf = (weight: string) => (/^\d/.test(weight || '') ? parseFloat(weight) : null);
const round = (n: number) => Math.round(n * 10) / 10;

/** How far the suggestion moves things, measured from the next session's exercise; null where it doesn't apply. */
type Delta = { w?: number; sets?: number; reps?: number; hold?: number };
function deltaFor(s: Suggestion, ex: db.Exercise): Delta | null {
  const c = s.change;
  if (!c) return null;
  if (s.kind === 'heavier' || s.kind === 'lighter') {
    const w = lbOf(ex.weight);
    if (c.weight_lb == null || w == null) return null;
    return { w: round(c.weight_lb - w) };
  }
  const cur = setsOf(ex.sets || '');
  if (!cur) return null;
  const sets = c.sets != null ? c.sets - cur.sets : 0;
  if (s.kind === 'more_reps') {
    if (cur.hold != null || cur.reps == null || (c.reps == null && c.sets == null)) return null;
    return { sets, reps: c.reps != null ? c.reps - cur.reps : 0 };
  }
  if (s.kind === 'longer_hold') {
    if (cur.hold == null || c.hold_seconds == null) return null;
    return { sets, hold: c.hold_seconds - cur.hold };
  }
  return null;
}

/** Whether the step goes the way the suggestion says (a "go heavier" that would lower things is no change). */
function rightWay(kind: Kind, d: Delta): boolean {
  if (kind === 'heavier') return (d.w ?? 0) > 0;
  if (kind === 'lighter') return (d.w ?? 0) < 0;
  if (kind === 'more_reps') return (d.reps ?? 0) >= 0 && (d.sets ?? 0) >= 0 && ((d.reps ?? 0) > 0 || (d.sets ?? 0) > 0);
  if (kind === 'longer_hold') return (d.hold ?? 0) > 0 && (d.sets ?? 0) >= 0;
  return false;
}

/** One session's exercise moved by the step, or null where it doesn't apply (a band, a timed hold for reps). */
function applyDelta(kind: Kind, d: Delta, ex: db.Exercise): { patch: db.ExercisePatch; before: string; after: string } | null {
  if (kind === 'heavier' || kind === 'lighter') {
    const w = lbOf(ex.weight);
    if (w == null) return null;
    const after = Math.max(0, round(w + (d.w ?? 0))) + ' lb';
    return { patch: { weight: after }, before: ex.weight, after };
  }
  const cur = setsOf(ex.sets || '');
  if (!cur) return null;
  const sets = Math.max(1, cur.sets + (d.sets ?? 0));
  if (kind === 'more_reps') {
    if (cur.hold != null || cur.reps == null) return null;
    const after = sets + ' × ' + Math.max(1, cur.reps + (d.reps ?? 0));
    return { patch: { sets: after }, before: ex.sets, after };
  }
  if (kind === 'longer_hold') {
    if (cur.hold == null) return null;
    const after = sets + ' × ' + Math.max(5, cur.hold + (d.hold ?? 0)) + ' sec';
    return { patch: { sets: after }, before: ex.sets, after };
  }
  return null;
}

/** The step in words, for the sheet and the card: "5 lb", "2 reps", "1 set and 2 reps", "15 sec". */
function stepText(kind: Kind, d: Delta): string {
  const n = (x: number, one: string) => Math.abs(x) + ' ' + one + (Math.abs(x) === 1 ? '' : 's');
  if (kind === 'heavier' || kind === 'lighter') return Math.abs(d.w ?? 0) + ' lb';
  const parts: string[] = [];
  if (d.sets) parts.push(n(d.sets, 'set'));
  if (kind === 'more_reps' && d.reps) parts.push(n(d.reps, 'rep'));
  if (kind === 'longer_hold' && d.hold) parts.push(Math.abs(d.hold) + ' sec');
  return parts.join(' and ');
}

async function planFor(s: Suggestion, today: string): Promise<Plan> {
  if (s.kind === 'move_day') {
    const c = s.change;
    if (!s.workout || !c?.from_date || !c.to_date) return { kind: 'none', why: 'The coach didn’t say which day to move.', short: 'No day to move' };
    if (c.to_date < today) return { kind: 'none', why: 'That day has already passed.', short: 'That day has passed' };
    const hit = await db.sessionOn(s.workout, c.from_date);
    if (!hit) return { kind: 'none', why: `There’s no ${s.workout} left to move on that day.`, short: 'Nothing left to move that day', done: true };
    return { kind: 'move', workout: s.workout, entryId: hit.entryId, from: c.from_date, to: c.to_date };
  }
  if (s.kind === 'add') return addPlan(s, today);
  if (!s.exercise) return { kind: 'none', why: 'The coach didn’t say which exercise.', short: 'No exercise named' };
  const hits = await db.upcomingWithExercise(s.exercise, today, s.workout);
  // The step is measured from the next session the suggestion applies to.
  let delta: Delta | null = null;
  for (const h of hits) {
    delta = deltaFor(s, h.exercise);
    if (delta) break;
  }
  if (!hits.length) return { kind: 'none', why: `${s.exercise} isn’t in any of your upcoming workouts.`, short: 'Not in your upcoming workouts' };
  if (!delta || !rightWay(s.kind, delta))
    return { kind: 'none', why: `Your upcoming workouts already have ${s.exercise} there.`, short: 'Already in your plan', done: true };
  const plan: { entryId: string; patch: db.ExercisePatch }[] = [];
  const undo: { entryId: string; patch: db.ExercisePatch }[] = [];
  const steps: Step[] = [];
  const dates = new Set<string>();
  const workouts = new Set<string>();
  for (const h of hits) {
    const p = applyDelta(s.kind, delta, h.exercise);
    if (!p || p.before === p.after) continue;
    plan.push({ entryId: h.entryId, patch: p.patch });
    undo.push({ entryId: h.entryId, patch: 'weight' in p.patch ? { weight: h.exercise.weight } : { sets: h.exercise.sets } });
    dates.add(h.date);
    workouts.add(h.workoutName);
    const last = steps[steps.length - 1];
    if (last && last.before === p.before && last.after === p.after) last.to = h.date;
    else if (!(last && last.to === h.date && last.before === p.before)) steps.push({ from: h.date, to: h.date, before: p.before, after: p.after });
  }
  if (!plan.length) return { kind: 'none', why: `Your upcoming workouts already have ${s.exercise} there.`, short: 'Already in your plan', done: true };
  return {
    kind: 'exercise',
    exercise: s.exercise,
    before: steps[0].before,
    after: steps[0].after,
    by: stepText(s.kind, delta),
    steps,
    plan,
    undo,
    count: new Set(plan.map((x) => x.entryId)).size,
    dates: [...dates].sort(),
    workouts: [...workouts],
  };
}

// An exercise added for a muscle that's getting little work: to every upcoming session of the workout the coach
// named, at the coach's sets and reps, wherever it isn't there already.
async function addPlan(s: Suggestion, today: string): Promise<Plan> {
  const name = s.change?.new_exercise;
  if (!s.workout || !name) return { kind: 'none', why: 'The coach didn’t say what to add where.', short: 'Nothing to add' };
  const [sessions, found] = await Promise.all([db.upcomingOfWorkoutNamed(s.workout, today, name), db.spellbookExercise(name)]);
  if (!found) return { kind: 'none', why: `${name} isn’t in your Spellbook.`, short: 'Not in your Spellbook' };
  if (!sessions.length) return { kind: 'none', why: `There’s no ${s.workout} left in your plan.`, short: `No ${s.workout} coming up` };
  const open = sessions.filter((x) => !x.has);
  if (!open.length) return { kind: 'none', why: `${s.workout} already has ${name}.`, short: 'Already in your plan', done: true };
  const c = s.change;
  const sets = c?.hold_seconds
    ? `${c.sets || 3} × ${c.hold_seconds} sec`
    : c?.reps
      ? `${c.sets || 3} × ${c.reps}`
      : found.sets;
  const exercise: db.Exercise = { ...found, sets };
  return {
    kind: 'add',
    workout: s.workout,
    exercise,
    before: plural(open[0].count, 'exercise'),
    after: plural(open[0].count + 1, 'exercise'),
    entryIds: open.map((x) => x.entryId),
    dates: open.map((x) => x.date),
  };
}

const dayText = (iso: string, weekday = false) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), month: 'short', day: 'numeric' });
};
const plural = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
/** The card's button for a change that does something: what one more tap on the sheet will do. */
const buttonFor = (p: Plan) =>
  p.kind === 'move'
    ? 'Move to ' + dayText(p.to, true)
    : p.kind === 'exercise'
      ? 'Change ' + plural(p.count, 'workout')
      : p.kind === 'add'
        ? 'Add to ' + plural(p.entryIds.length, 'workout')
        : '';

// Changes made from this week's check-in, on this device: what the suggestion now says it did, and what Undo needs to
// put it back, so Undo is still there after leaving Progress and coming back. (Saved before Undo was kept: text only.)
type UndoData =
  | { kind: 'exercise'; exercise: string; patches: { entryId: string; patch: db.ExercisePatch }[] }
  | { kind: 'move'; entryId: string; from: string }
  | { kind: 'add'; exercise: string; entryIds: string[] }
  | { kind: 'lighter'; applied: LighterApplied };
type Applied = { text: string; undo?: UndoData };
const appliedKey = (weekStart: string) => 'moonshot.coach.applied.' + weekStart;
export function readApplied(weekStart: string): Record<number, Applied> {
  try {
    const raw = localStorage.getItem(appliedKey(weekStart));
    const got = raw ? (JSON.parse(raw) as Record<number, string | Applied>) : {};
    return Object.fromEntries(Object.entries(got).map(([k, a]) => [k, typeof a === 'string' ? { text: a } : a]));
  } catch {
    return {};
  }
}
function writeApplied(weekStart: string, applied: Record<number, Applied>) {
  try {
    localStorage.setItem(appliedKey(weekStart), JSON.stringify(applied));
  } catch {
    /* private mode: it just won't be remembered */
  }
}

const mark: CSSProperties = {
  width: '36px',
  height: '36px',
  borderRadius: 'var(--radius-full)',
  background: 'var(--gradient-gem)',
  display: 'grid',
  placeItems: 'center',
  flex: 'none',
};

/** The weekly check-in on Progress: compact, with the rest of the suggestions opening in place. */
export function CoachCard({
  v,
  style,
}: {
  v: PlannerVals;
  style?: CSSProperties;
}) {
  const [reply, setReply] = useState<Reply | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const [applied, setApplied] = useState<Record<number, Applied>>({});
  // Changes made during this visit: they keep their tick and Undo in place until leaving Progress, then they go.
  const [appliedNow, setAppliedNow] = useState<number[]>([]);
  // "N done · Show": done suggestions brought back.
  const [showDone, setShowDone] = useState(false);
  // What each suggestion would change, worked out as soon as the check-in is shown (and again after any change), so a
  // button is only offered where it does something, with the count on it.
  const [plans, setPlans] = useState<Record<number, Plan>>({});
  const [planRun, setPlanRun] = useState(0);
  const [sheet, setSheet] = useState<{ i: number; s: Suggestion; plan: Plan | null } | null>(null);
  // Refresh after changes were made from this check-in: asked first, since the new one replaces it.
  const [refreshAsk, setRefreshAsk] = useState(false);
  // Compact: the headline and the first suggestion still to act on; the summary and the rest open in place.
  const [openHere, setOpen] = useState(false);
  const open = openHere;
  // Shown last time on this device: while the check-in loads, the card holds its place so Progress doesn't jump.
  const [seen, setSeen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sheetProblem, setSheetProblem] = useState<string | null>(null);
  // A lighter week suggestion: its own sheet, with which week and how light.
  const [lighterSheet, setLighterSheet] = useState<{ i: number; s: Suggestion } | null>(null);

  useEffect(() => {
    try {
      setSeen(localStorage.getItem(SEEN_KEY) === '1');
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    let live = true;
    fetch('/api/coach?today=' + isoOf(new Date()), { cache: 'no-store' })
      .then((r) => r.json() as Promise<Reply>)
      .then((r) => {
        if (!live) return;
        setReply(r);
        try {
          if (r.state === 'ok') localStorage.setItem(SEEN_KEY, '1');
          else localStorage.removeItem(SEEN_KEY);
        } catch {
          /* private mode */
        }
        if (r.checkIn) {
          setHidden(readHidden(r.checkIn.weekStart));
          setApplied(readApplied(r.checkIn.weekStart));
        }
      })
      .catch(() => live && setReply({ state: 'error' }));
    return () => {
      live = false;
    };
  }, []);

  // Lighter weeks taken (on any device), so the workout page can say so under the date.
  useEffect(() => {
    if (reply?.state !== 'ok') return;
    db.lighterWeeks()
      .then((list) => list && writeLighter(list))
      .catch(() => undefined);
  }, [reply?.state]);

  const current = reply?.checkIn ?? null;
  useEffect(() => {
    if (!current) return;
    let live = true;
    const today = isoOf(new Date());
    setPlans({});
    current.suggestions.forEach((s, i) => {
      if (!CHANGES.includes(s.kind)) return;
      planFor(s, today)
        .catch((): Plan => ({ kind: 'none', why: 'Your workouts couldn’t be read just now. Try again in a moment.', short: 'Couldn’t check your plan' }))
        .then((plan) => live && setPlans((old) => ({ ...old, [i]: plan })));
    });
    return () => {
      live = false;
    };
  }, [current, planRun]);

  const ask = useCallback(async () => {
    setAsking(true);
    setProblem(null);
    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ today: isoOf(new Date()) }),
      });
      const r = (await res.json()) as Reply;
      if (r.state === 'ok' && r.checkIn) {
        setReply(r);
        setHidden(readHidden(r.checkIn.weekStart));
        // A fresh check-in has new suggestions: what was changed from the last one no longer lines up.
        setApplied({});
        setAppliedNow([]);
        setShowDone(false);
        writeApplied(r.checkIn.weekStart, {});
      } else {
        setProblem(PROBLEMS[r.state] ?? PROBLEMS.error);
        setReply((old) => (old ? { ...old, left: r.left ?? old.left } : old));
      }
    } catch {
      setProblem(PROBLEMS.error);
    }
    setAsking(false);
  }, []);

  if (!reply)
    return seen ? (
      <Card as="section" aria-busy="true" aria-label="Weekly check-in" style={{ ...style, minHeight: '200px' }}>
        <Text variant="body" as="p" tone="muted" style={{ margin: 0 }}>
          Loading your check-in…
        </Text>
      </Card>
    ) : null;
  if (reply.state !== 'ok') return null;
  const check = reply.checkIn ?? null;
  const left = reply.left ?? 0;
  // Done suggestions leave the card (rule 7): made from the card, or already true of the plan.
  const today = isoOf(new Date());
  const arranged = arrangeSuggestions(
    check
      ? check.suggestions.map((s, i) => ({
          kind: s.kind,
          applied: !!applied[i],
          appliedNow: appliedNow.includes(i),
          alreadyInPlan: plans[i]?.kind === 'none' && !!(plans[i] as { done?: boolean }).done,
          lighterTaken: s.kind === 'lighter_week' && !!lighterOn(s.change?.from_date || nextWeek(today).from),
          swapGone: s.kind === 'swap' && !!s.exercise && !v.coachCanOpen(s.exercise),
        }))
      : [],
    hidden,
    showDone,
  );
  const shown = check ? arranged.shown.map((i) => ({ s: check.suggestions[i], i })) : [];
  const doneHere = arranged.folded.length;
  // Folded, one suggestion: the first not yet acted on (a "keep it" needs nothing), else the first.
  const first = shown.find(({ s, i }) => !applied[i] && s.kind !== 'keep') ?? shown[0];
  const list = open || !first ? shown : [first];
  const more = shown.length - list.length;
  // With nothing else folded away, the summary shows too: there's nothing to open.
  const showSummary = open || shown.length <= 1;

  const hiddenHere = check ? hidden.filter((i) => i < check.suggestions.length).length : 0;
  const showHidden = () => {
    if (!check) return;
    setHidden([]);
    writeHidden(check.weekStart, []);
    setOpen(true);
  };

  const notNow = (i: number) => {
    if (!check) return;
    const next = [...hidden, i];
    setHidden(next);
    writeHidden(check.weekStart, next);
  };

  const markApplied = (i: number, a: Applied | null) => {
    if (!check) return;
    const next = { ...applied };
    if (a) next[i] = a;
    else delete next[i];
    setApplied(next);
    if (a) setAppliedNow((now) => (now.includes(i) ? now : [...now, i]));
    writeApplied(check.weekStart, next);
  };

  // The sheet opens on the plan already worked out for the card.
  const openSheet = (i: number, s: Suggestion) => {
    setSheet({ i, s, plan: plans[i] ?? null });
    setSheetProblem(null);
  };

  // A swap: the next workout with that exercise, opened in Edit with the coach's pick searched for.
  const canSwap = (s: Suggestion) => !!s.exercise && v.coachCanOpen(s.exercise);

  const refresh = () => {
    if (Object.keys(applied).length) setRefreshAsk(true);
    else ask();
  };

  const confirm = async () => {
    const p = sheet?.plan;
    if (!sheet || !p || p.kind === 'none') return;
    setSaving(true);
    setSheetProblem(null);
    let done: boolean;
    let text: string;
    let undo: UndoData;
    if (p.kind === 'exercise') {
      done = await v.coachSave(() => db.patchSessions(p.exercise, p.plan, today));
      text =
        p.steps.length > 1
          ? `${sheet.s.kind === 'lighter' ? 'Down' : 'Up'} ${p.by} in ${plural(p.count, 'workout')}`
          : `Changed to ${p.after} in ${plural(p.count, 'workout')}`;
      undo = { kind: 'exercise', exercise: p.exercise, patches: p.undo };
    } else if (p.kind === 'add') {
      done = await v.coachSave(() => db.addToSessions(p.exercise, p.entryIds, today));
      text = `Added ${p.exercise.name} to ${plural(p.entryIds.length, 'workout')}`;
      undo = { kind: 'add', exercise: p.exercise.name, entryIds: p.entryIds };
    } else {
      done = await v.coachSave(() => db.moveSession(p.entryId, p.to));
      text = `Moved to ${dayText(p.to, true)}`;
      undo = { kind: 'move', entryId: p.entryId, from: p.from };
    }
    setSaving(false);
    if (!done) {
      setSheetProblem('That didn’t save. Check your connection and try again.');
      return;
    }
    markApplied(sheet.i, { text, undo });
    setSheet(null);
    setPlanRun((n) => n + 1);
  };

  const undoChange = async (i: number) => {
    const u = applied[i]?.undo;
    if (!u) return;
    const before = applied[i];
    markApplied(i, null);
    if (u.kind === 'lighter') {
      if (!(await undoLighter(v.coachSave, u.applied))) markApplied(i, before);
      return;
    }
    const done = await v.coachSave(() =>
      u.kind === 'exercise'
        ? db.patchSessions(u.exercise, u.patches, isoOf(new Date()))
        : u.kind === 'add'
          ? db.removeFromSessions(u.exercise, u.entryIds, isoOf(new Date()))
          : db.moveSession(u.entryId, u.from),
    );
    // Not saved: the change is still there, and so is its Undo.
    if (!done) markApplied(i, before);
    setPlanRun((n) => n + 1);
  };

  const p = sheet?.plan ?? null;

  return (
    <Card as="section" aria-labelledby="coach-title" style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span style={mark} aria-hidden="true">
          <Moon color="var(--color-surface)" size={18} />
        </span>
        <div style={{ flex: '1', minWidth: '0' }}>
          <SectionLabel as="h2" label={<span id="coach-title">Weekly check-in</span>} tone="ink" />
          {check ? (
            <Text variant="small" as="p" tone="muted" style={{ margin: 0 }}>
              {checkedOn(check.createdAt)}
            </Text>
          ) : null}
        </div>
      </div>

      <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        {asking ? (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Your coach is reading your last four weeks. This takes about half a minute.
          </Text>
        ) : check ? (
          <>
            {check.headline ? (
              <Text variant="subheading" as="p" style={{ margin: 0 }}>
                {check.headline}
              </Text>
            ) : null}
            {showSummary ? (
              <Text variant="body" as="p" tone="ink" style={{ margin: 0 }}>
                {check.summary}
              </Text>
            ) : null}
            {arranged.allDone ? (
              <Text variant="body" as="p" tone="ink" weight="semibold" style={{ margin: 0 }}>
                All done for this week.
              </Text>
            ) : null}
            {list.length ? (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {list.map(({ s, i }) => (
                  <li
                    key={i}
                    style={{ background: 'var(--color-mist)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}
                  >
                    <Text variant="micro" as="span" style={{ color: KINDS[s.kind]?.color ?? 'var(--color-slate)' }}>
                      {KINDS[s.kind]?.label ?? 'Suggestion'}
                      {s.exercise ? ' · ' + s.exercise : s.workout ? ' · ' + s.workout : ''}
                    </Text>
                    <Text variant="body" as="p" tone="ink" style={{ margin: 0 }}>
                      {s.text}
                    </Text>
                    {applied[i] ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--color-accent-deep)', fontWeight: 'var(--font-weight-semibold)' }}>
                          <span aria-hidden="true" style={{ width: '22px', height: '22px', borderRadius: 'var(--radius-full)', background: 'var(--color-accent)', display: 'grid', placeItems: 'center' }}>
                            <Check color="var(--color-surface)" size={13} strokeWidth={2.8} />
                          </span>
                          {applied[i].text}
                        </span>
                        {applied[i].undo ? (
                          <Button tone="neutral" variant="ghost" size="sm" onClick={() => undoChange(i)}>
                            Undo
                          </Button>
                        ) : null}
                      </div>
                    ) : s.kind !== 'keep' ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                        {CHANGES.includes(s.kind) ? (
                          !plans[i] ? (
                            <Button tone="primary" size="sm" disabled>
                              Make this change
                            </Button>
                          ) : plans[i].kind === 'none' ? (
                            <Text variant="body" tone="muted" style={{ alignSelf: 'center', marginRight: 'var(--space-2)' }}>
                              {(plans[i] as { short: string }).short}
                            </Text>
                          ) : (
                            <Button tone="primary" size="sm" onClick={() => openSheet(i, s)}>
                              {buttonFor(plans[i])}
                            </Button>
                          )
                        ) : s.kind === 'lighter_week' ? (
                          lighterOn(s.change?.from_date || nextWeek(isoOf(new Date())).from) ? (
                            <Text variant="body" tone="muted" style={{ alignSelf: 'center', marginRight: 'var(--space-2)' }}>
                              Already a lighter week
                            </Text>
                          ) : (
                            <Button tone="primary" size="sm" onClick={() => setLighterSheet({ i, s })}>
                              Make a week lighter
                            </Button>
                          )
                        ) : s.kind === 'swap' ? (
                          canSwap(s) ? (
                            <Button tone="primary" size="sm" onClick={() => v.coachOpenExercise(s.exercise as string, s.change?.new_exercise ?? null)}>
                              {s.change?.new_exercise ? 'Swap in Edit' : 'Open in Edit'}
                            </Button>
                          ) : (
                            <Text variant="body" tone="muted" style={{ alignSelf: 'center', marginRight: 'var(--space-2)' }}>
                              Not in your upcoming workouts
                            </Text>
                          )
                        ) : null}
                        <Button tone="neutral" variant="ghost" size="sm" onClick={() => notNow(i)}>
                          Not now
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {(more > 0 || (open && shown.length > 1)) ? (
              <Button
                tone="secondary"
                variant="ghost"
                size="sm"
                fullWidth
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                style={{ borderTop: '1px solid var(--color-line)', borderRadius: 0 }}
              >
                {open ? 'Show less' : more === 1 ? '1 more suggestion' : more + ' more suggestions'}
                <ChevronDown color="var(--color-accent-deep)" strokeWidth={2.2} size={14} style={open ? { transform: 'rotate(180deg)' } : undefined} />
              </Button>
            ) : null}
          </>
        ) : (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Your coach looks over your last four weeks, set by set, and suggests what to change next week. Nothing
            changes until you confirm it.
          </Text>
        )}


        {problem ? (
          <Callout tone="danger" role="alert">
            {problem}
          </Callout>
        ) : null}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)', marginTop: 'var(--space-4)' }}>
        {check ? (
          <Button tone="neutral" variant="ghost" size="sm" onClick={refresh} disabled={asking || left < 1}>
            {asking ? 'Checking in…' : 'Refresh'}
          </Button>
        ) : (
          <Button tone="primary" size="md" onClick={ask} disabled={asking || left < 1}>
            {asking ? 'Checking in…' : 'Get this week’s check-in'}
          </Button>
        )}
        {/* Said only when it's about to matter: one left, or none. */}
        {left <= 1 ? (
          <Text variant="small" tone="muted">
            {left < 1 ? 'No coach requests left today' : '1 coach request left today'}
          </Text>
        ) : null}
        {/* Done suggestions: a way to see them again, and undo a change. */}
        {check && doneHere > 0 && !showDone ? (
          <Button
            tone="neutral"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowDone(true);
              setOpen(true);
            }}
            style={{ marginLeft: 'auto' }}
          >
            {doneHere} done · Show
          </Button>
        ) : null}
        {/* Suggestions set aside with Not now: a way to bring them back. */}
        {check && hiddenHere > 0 ? (
          <Button tone="neutral" variant="ghost" size="sm" onClick={showHidden} style={doneHere > 0 && !showDone ? undefined : { marginLeft: 'auto' }}>
            {hiddenHere} set aside · Show
          </Button>
        ) : null}
      </div>

      <Dialog
        open={refreshAsk}
        onClose={() => setRefreshAsk(false)}
        title="Get a new check-in?"
        actions={
          <>
            <Button tone="neutral" variant="ghost" size="md" onClick={() => setRefreshAsk(false)}>
              Cancel
            </Button>
            <Button
              tone="primary"
              size="md"
              onClick={() => {
                setRefreshAsk(false);
                ask();
              }}
            >
              Get a new one
            </Button>
          </>
        }
      >
        <Text variant="body" as="p" tone="slate" style={{ margin: 'var(--space-3) 0 0' }}>
          You made {plural(Object.keys(applied).length, 'change')} from this check-in. A new one replaces it and uses one of
          today’s coach requests. Your changes stay in your plan, but you won’t be able to undo them from here.
        </Text>
      </Dialog>

      <LighterWeekSheet
        open={!!lighterSheet}
        onClose={() => setLighterSheet(null)}
        save={v.coachSave}
        startOn={lighterSheet?.s.change?.from_date ?? null}
        onDone={(a) => {
          if (lighterSheet) markApplied(lighterSheet.i, { text: rangeText(a.from, a.to) + ' is a lighter week', undo: { kind: 'lighter', applied: a } });
          setLighterSheet(null);
        }}
      />

      <Dialog
        open={!!sheet}
        onClose={() => !saving && setSheet(null)}
        variant="sheet"
        size="sm"
        title={
          sheet
            ? sheet.s.kind === 'move_day'
              ? sheet.s.workout ?? 'Move a day'
              : sheet.s.kind === 'add'
                ? 'Add ' + (sheet.s.change?.new_exercise ?? 'an exercise')
                : sheet.s.exercise ?? 'Make this change'
            : ''
        }
        actions={
          <>
            <Button tone="neutral" variant="ghost" size="md" onClick={() => setSheet(null)} disabled={saving}>
              {p?.kind === 'none' ? 'Close' : 'Cancel'}
            </Button>
            {p && p.kind !== 'none' ? (
              <Button tone="primary" size="md" onClick={confirm} disabled={saving}>
                {saving ? 'Saving…' : p.kind === 'move' ? 'Move it' : p.kind === 'add' ? `Add to ${plural(p.entryIds.length, 'workout')}` : `Change ${plural(p.count, 'workout')}`}
              </Button>
            ) : null}
          </>
        }
      >
        <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
          {!p ? (
            <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
              Looking at your upcoming workouts…
            </Text>
          ) : p.kind === 'none' ? (
            <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
              {p.why}
            </Text>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 'var(--space-2)', background: 'var(--color-mist)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', textAlign: 'center' }}>
                <span>
                  <Text variant="micro" as="span" tone="muted" style={{ display: 'block' }}>
                    {p.kind === 'exercise' && p.steps.length > 1 ? 'Next workout' : 'Now'}
                  </Text>
                  <Text variant="heading" as="span" tone="muted" style={{ display: 'block' }}>
                    {p.kind === 'move' ? dayText(p.from, true) : p.before}
                  </Text>
                </span>
                <span aria-hidden="true">→</span>
                <span>
                  <Text variant="micro" as="span" tone="muted" style={{ display: 'block' }}>
                    New
                  </Text>
                  <Text variant="heading" as="span" tone="accent" style={{ display: 'block' }}>
                    {p.kind === 'move' ? dayText(p.to, true) : p.after}
                  </Text>
                </span>
              </div>
              {p.kind === 'exercise' && p.steps.length > 1 ? (
                // The plan changes week by week: each run of sessions with its own before and after, so it's clear
                // every week moves by the same step and none goes the other way.
                <div>
                  <Text variant="body" as="p" weight="semibold" tone="ink" style={{ margin: 0 }}>
                    {sheet?.s.kind === 'lighter' ? 'Every week goes down ' : 'Every week goes up '}
                    {p.by}, so your plan keeps its steps:
                  </Text>
                  <ul style={{ listStyle: 'none', margin: 'var(--space-2) 0 0', padding: 0 }}>
                    {p.steps.map((st, k) => (
                      <li
                        key={k}
                        style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 'var(--space-1) var(--space-3)', padding: 'var(--space-2) 0', borderTop: k ? '1px solid var(--color-line)' : undefined }}
                      >
                        <Text variant="body" tone="slate">
                          {st.from === st.to ? dayText(st.from, true) : dayText(st.from) + ' to ' + dayText(st.to)}
                        </Text>
                        <Text variant="body" tone="ink" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {st.before} → <b>{st.after}</b>
                        </Text>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
                {p.kind === 'move'
                  ? 'Only this one workout moves. The rest of your plan stays where it is.'
                  : p.kind === 'add'
                    ? `${p.exercise.name}, ${p.exercise.sets}, goes at the end of ${p.workout} in ${plural(p.entryIds.length, 'upcoming workout')} (${
                        p.dates.length === 1 ? dayText(p.dates[0]) : dayText(p.dates[0]) + ' to ' + dayText(p.dates[p.dates.length - 1])
                      }). Workouts you’ve done keep what they had.`
                    : `In ${plural(p.count, 'upcoming workout')} (${p.workouts.join(', ')}), ${
                      p.dates.length === 1 ? dayText(p.dates[0]) : dayText(p.dates[0]) + ' to ' + dayText(p.dates[p.dates.length - 1])
                    }. Workouts you’ve done keep what they had.`}
              </Text>
            </>
          )}
          {sheetProblem ? (
            <Callout tone="danger" role="alert">
              {sheetProblem}
            </Callout>
          ) : null}
        </div>
      </Dialog>
    </Card>
  );
}
