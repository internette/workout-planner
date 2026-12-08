'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { Card } from '@moonshot/design-system/card';
import { Check, Moon } from '@moonshot/design-system/icons';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { isoOf } from '@/frontend/shared/helpers';
import * as db from '@/frontend/data/plannerData';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

// Progress: the weekly coach check-in. Claude looks over the last four weeks and suggests what to change; the server
// (/api/coach) keeps each week's check-in, so opening Progress again shows it without asking Claude again. When the
// coach is off, not set up, or for someone it isn't turned on for, the card isn't shown at all.
// Make this change opens a sheet with the before and after and which upcoming workouts it changes; one more tap saves
// it, and Undo puts them back. A swap opens the next workout with that exercise instead, where Edit is.

type Kind = 'heavier' | 'lighter' | 'more_reps' | 'longer_hold' | 'move_day' | 'swap' | 'keep';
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
  heavier: { label: 'Go heavier', color: 'var(--color-pink-deep)' },
  lighter: { label: 'Go lighter', color: 'var(--color-pink-deep)' },
  more_reps: { label: 'More reps', color: 'var(--color-pink-deep)' },
  longer_hold: { label: 'Longer hold', color: 'var(--color-teal-deep)' },
  move_day: { label: 'Move a day', color: 'var(--color-periwinkle-deep)' },
  swap: { label: 'Swap an exercise', color: 'var(--color-periwinkle-deep)' },
  keep: { label: 'Keep it', color: 'var(--color-gold-deep)' },
};

// The suggestions Make this change can save; a swap opens the workout instead.
const CHANGES: Kind[] = ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day'];

const PROBLEMS: Record<string, string> = {
  limit: 'You’ve used today’s coach requests. Try again tomorrow.',
  refused: 'The coach couldn’t write this one. Try again later.',
  busy: 'The coach is busy right now. Try again in a minute.',
  error: 'The coach didn’t answer. Try again in a moment.',
};

// Suggestions set aside with Not now, per week, on this device only.
const hiddenKey = (weekStart: string) => 'moonshot.coach.hidden.' + weekStart;
function readHidden(weekStart: string): number[] {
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

// What Make this change will do, worked out from the upcoming workouts before anything is saved.
type Plan =
  | { kind: 'exercise'; exercise: string; before: string; after: string; plan: { entryId: string; patch: db.ExercisePatch }[]; undo: { entryId: string; patch: db.ExercisePatch }[]; count: number; dates: string[]; workouts: string[] }
  | { kind: 'move'; workout: string; entryId: string; from: string; to: string }
  | { kind: 'none'; why: string };

const setsOf = (text: string) => {
  const h = text.match(/^(\d+)\s*[×x]\s*(\d+)\s*sec/i);
  if (h) return { sets: Number(h[1]), reps: null as number | null, hold: Number(h[2]) as number | null };
  const m = text.match(/^(\d+)\s*[×x]\s*(\d+)/);
  return m ? { sets: Number(m[1]), reps: Number(m[2]) as number | null, hold: null as number | null } : null;
};

/** The new value of one exercise for this suggestion, or null where it doesn't apply (a band, a timed hold for reps). */
function patchFor(s: Suggestion, ex: db.Exercise): { patch: db.ExercisePatch; before: string; after: string } | null {
  const c = s.change;
  if (!c) return null;
  if (s.kind === 'heavier' || s.kind === 'lighter') {
    if (c.weight_lb == null || !/^\d/.test(ex.weight || '')) return null;
    const after = c.weight_lb + ' lb';
    return { patch: { weight: after }, before: ex.weight, after };
  }
  const cur = setsOf(ex.sets || '');
  if (!cur) return null;
  if (s.kind === 'more_reps') {
    if (cur.hold != null || (c.reps == null && c.sets == null)) return null;
    const after = (c.sets ?? cur.sets) + ' × ' + (c.reps ?? cur.reps);
    return { patch: { sets: after }, before: ex.sets, after };
  }
  if (s.kind === 'longer_hold') {
    if (cur.hold == null || c.hold_seconds == null) return null;
    const after = (c.sets ?? cur.sets) + ' × ' + c.hold_seconds + ' sec';
    return { patch: { sets: after }, before: ex.sets, after };
  }
  return null;
}

async function planFor(s: Suggestion, today: string): Promise<Plan> {
  if (s.kind === 'move_day') {
    const c = s.change;
    if (!s.workout || !c?.from_date || !c.to_date) return { kind: 'none', why: 'The coach didn’t say which day to move.' };
    if (c.to_date < today) return { kind: 'none', why: 'That day has already passed.' };
    const hit = await db.sessionOn(s.workout, c.from_date);
    if (!hit) return { kind: 'none', why: `There’s no ${s.workout} left to move on that day.` };
    return { kind: 'move', workout: s.workout, entryId: hit.entryId, from: c.from_date, to: c.to_date };
  }
  if (!s.exercise) return { kind: 'none', why: 'The coach didn’t say which exercise.' };
  const hits = await db.upcomingWithExercise(s.exercise, today, s.workout);
  const plan: { entryId: string; patch: db.ExercisePatch }[] = [];
  const undo: { entryId: string; patch: db.ExercisePatch }[] = [];
  const befores = new Set<string>();
  let after = '';
  const dates = new Set<string>();
  const workouts = new Set<string>();
  for (const h of hits) {
    const p = patchFor(s, h.exercise);
    if (!p || p.before === p.after) continue;
    plan.push({ entryId: h.entryId, patch: p.patch });
    undo.push({ entryId: h.entryId, patch: 'weight' in p.patch ? { weight: h.exercise.weight } : { sets: h.exercise.sets } });
    befores.add(p.before);
    after = p.after;
    dates.add(h.date);
    workouts.add(h.workoutName);
  }
  if (!plan.length) return { kind: 'none', why: `None of your upcoming workouts would change: ${s.exercise} is already there, or isn’t planned.` };
  const before = befores.size === 1 ? [...befores][0] : 'Varies';
  return { kind: 'exercise', exercise: s.exercise, before, after, plan, undo, count: new Set(plan.map((x) => x.entryId)).size, dates: [...dates].sort(), workouts: [...workouts] };
}

const dayText = (iso: string, weekday = false) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), month: 'short', day: 'numeric' });
};
const plural = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');

// Changes made from this week's check-in, on this device: what the suggestion now says it did.
const appliedKey = (weekStart: string) => 'moonshot.coach.applied.' + weekStart;
function readApplied(weekStart: string): Record<number, string> {
  try {
    const raw = localStorage.getItem(appliedKey(weekStart));
    return raw ? (JSON.parse(raw) as Record<number, string>) : {};
  } catch {
    return {};
  }
}
function writeApplied(weekStart: string, applied: Record<number, string>) {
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

export function CoachCard({ v, style }: { v: PlannerVals; style?: CSSProperties }) {
  const [reply, setReply] = useState<Reply | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const [applied, setApplied] = useState<Record<number, string>>({});
  const [undos, setUndos] = useState<Record<number, () => Promise<unknown>>>({});
  const [sheet, setSheet] = useState<{ i: number; s: Suggestion; plan: Plan | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sheetProblem, setSheetProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch('/api/coach?today=' + isoOf(new Date()), { cache: 'no-store' })
      .then((r) => r.json() as Promise<Reply>)
      .then((r) => {
        if (!live) return;
        setReply(r);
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
        setUndos({});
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

  if (!reply || reply.state !== 'ok') return null;
  const check = reply.checkIn ?? null;
  const left = reply.left ?? 0;
  const shown = check ? check.suggestions.map((s, i) => ({ s, i })).filter(({ i }) => !hidden.includes(i)) : [];

  const notNow = (i: number) => {
    if (!check) return;
    const next = [...hidden, i];
    setHidden(next);
    writeHidden(check.weekStart, next);
  };

  const markApplied = (i: number, text: string | null, undo?: () => Promise<unknown>) => {
    if (!check) return;
    const next = { ...applied };
    if (text) next[i] = text;
    else delete next[i];
    setApplied(next);
    writeApplied(check.weekStart, next);
    setUndos((u) => {
      const n = { ...u };
      if (undo) n[i] = undo;
      else delete n[i];
      return n;
    });
  };

  const openSheet = (i: number, s: Suggestion) => {
    setSheet({ i, s, plan: null });
    setSheetProblem(null);
    planFor(s, isoOf(new Date()))
      .then((plan) => setSheet((cur) => (cur && cur.i === i ? { ...cur, plan } : cur)))
      .catch(() => setSheet((cur) => (cur && cur.i === i ? { ...cur, plan: { kind: 'none', why: 'Your workouts couldn’t be read just now. Try again in a moment.' } } : cur)));
  };

  const confirm = async () => {
    const p = sheet?.plan;
    if (!sheet || !p || p.kind === 'none') return;
    const today = isoOf(new Date());
    setSaving(true);
    setSheetProblem(null);
    let done: boolean;
    let text: string;
    let undo: () => Promise<unknown>;
    if (p.kind === 'exercise') {
      done = await v.coachSave(() => db.patchSessions(p.exercise, p.plan, today));
      text = `Changed to ${p.after} in ${plural(p.count, 'workout')}`;
      undo = () => v.coachSave(() => db.patchSessions(p.exercise, p.undo, isoOf(new Date())));
    } else {
      done = await v.coachSave(() => db.moveSession(p.entryId, p.to));
      text = `Moved to ${dayText(p.to, true)}`;
      undo = () => v.coachSave(() => db.moveSession(p.entryId, p.from));
    }
    setSaving(false);
    if (!done) {
      setSheetProblem('That didn’t save. Check your connection and try again.');
      return;
    }
    markApplied(sheet.i, text, undo);
    setSheet(null);
  };

  const undoChange = async (i: number) => {
    const u = undos[i];
    if (!u) return;
    markApplied(i, null);
    await u();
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
            <Text variant="body" as="p" tone="ink" style={{ margin: 0 }}>
              {check.summary}
            </Text>
            {shown.length ? (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {shown.map(({ s, i }) => (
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
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--color-pink-deep)', fontWeight: 'var(--font-weight-semibold)' }}>
                          <span aria-hidden="true" style={{ width: '22px', height: '22px', borderRadius: 'var(--radius-full)', background: 'var(--color-pink)', display: 'grid', placeItems: 'center' }}>
                            <Check color="var(--color-surface)" size={13} strokeWidth={2.8} />
                          </span>
                          {applied[i]}
                        </span>
                        {undos[i] ? (
                          <Button type="neutral" ghost size="sm" onClick={() => undoChange(i)}>
                            Undo
                          </Button>
                        ) : null}
                      </div>
                    ) : s.kind !== 'keep' ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                        {CHANGES.includes(s.kind) ? (
                          <Button type="primary" size="sm" onClick={() => openSheet(i, s)}>
                            Make this change
                          </Button>
                        ) : s.kind === 'swap' && s.exercise ? (
                          <Button type="primary" size="sm" onClick={() => v.coachOpenExercise(s.exercise as string)}>
                            Open workout
                          </Button>
                        ) : null}
                        <Button type="neutral" ghost size="sm" onClick={() => notNow(i)}>
                          Not now
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Your coach looks over your last four weeks, set by set, and suggests what to change next week. Nothing
            changes until you edit it yourself.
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
          <Button type="neutral" ghost size="sm" onClick={ask} disabled={asking || left < 1}>
            {asking ? 'Checking in…' : 'Refresh'}
          </Button>
        ) : (
          <Button type="primary" size="md" onClick={ask} disabled={asking || left < 1}>
            {asking ? 'Checking in…' : 'Get this week’s check-in'}
          </Button>
        )}
        <Text variant="small" tone="muted">
          {left < 1 ? 'No coach requests left today' : `${left} coach ${left === 1 ? 'request' : 'requests'} left today`}
        </Text>
      </div>

      <Dialog
        open={!!sheet}
        onClose={() => !saving && setSheet(null)}
        variant="sheet"
        size="sm"
        title={sheet ? (sheet.s.kind === 'move_day' ? sheet.s.workout ?? 'Move a day' : sheet.s.exercise ?? 'Make this change') : ''}
        actions={
          <>
            <Button type="neutral" ghost size="md" onClick={() => setSheet(null)} disabled={saving}>
              {p?.kind === 'none' ? 'Close' : 'Cancel'}
            </Button>
            {p && p.kind !== 'none' ? (
              <Button type="primary" size="md" onClick={confirm} disabled={saving}>
                {saving ? 'Saving…' : p.kind === 'move' ? 'Move it' : `Change ${plural(p.count, 'workout')}`}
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
                    Now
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
              <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
                {p.kind === 'move'
                  ? 'Only this one workout moves. The rest of your plan stays where it is.'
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
