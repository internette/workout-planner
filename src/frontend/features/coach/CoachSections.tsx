'use client';
// The coach's numbers on Progress, under the check-in card: the main lifts, sets per muscle, how hard each week felt,
// and (at the bottom of the page) earlier check-ins. They were the Coach page until it folded into Progress. The numbers are counted in the app
// (coach/model.ts), so they need no coach request. Tapping a muscle shows what worked it, and for a low one offers an
// exercise to add to the next workout that fits, with Undo, the same way the coach's own adds are saved. Under Effort,
// Take a lighter week makes a week easier any time (see LighterWeekSheet).
import { useEffect, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Dialog } from '@moonshot/design-system/dialog';
import { ChevronRight } from '@moonshot/design-system/icons';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { readApplied, readHidden } from '@/frontend/features/progress/CoachCard';
import { vendorOn } from '@/shared/vendors';
import { isoOf } from '@/frontend/shared/helpers';
import * as db from '@/frontend/data/plannerData';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import type { CoachMuscle } from './model';
import { LighterWeekSheet, undoLighter, type LighterApplied } from './LighterWeekSheet';
import { LIGHTER_EVENT, rangeText, readLighter, weeksSince, writeLighter } from '@/frontend/shared/lighterWeek';

type Coach = NonNullable<PlannerVals['coach']>;
type PastCheckIn = {
  headline: string;
  weekStart: string;
  suggestions: { kind: string; exercise: string | null; workout: string | null; text: string }[];
};

const LABELS: Record<string, string> = {
  heavier: 'Go heavier',
  lighter: 'Go lighter',
  more_reps: 'More reps',
  longer_hold: 'Longer hold',
  move_day: 'Move a day',
  swap: 'Swap an exercise',
  add: 'Add an exercise',
  lighter_week: 'Lighter week',
  keep: 'Keep it',
};

// A full bar is 12 sets a week, plenty for one muscle; more just fills it.
const FULL = 12;
const CLIMB = 'repeating-linear-gradient(135deg, var(--color-periwinkle) 0 3px, transparent 3px 6px)';

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const plural = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');

function MuscleRow({ m, onOpen }: { m: CoachMuscle; onOpen: () => void }) {
  const pct = Math.min(100, (m.perWeek / FULL) * 100);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${m.name}: ${m.perWeek} sets a week${m.low ? ', could use more' : ''}${m.climbing ? ', plus climbing' : ''}`}
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(84px, 7.5em) 1fr 2.5em',
        alignItems: 'center',
        gap: 'var(--space-3)',
        width: '100%',
        minHeight: '36px',
        padding: 0,
        border: 0,
        background: 'none',
        cursor: 'pointer',
        textAlign: 'left',
        color: 'inherit',
        font: 'inherit',
      }}
    >
      <Text variant="body" weight={m.low ? 'semibold' : undefined} style={m.low ? { color: 'var(--color-accent-deep)' } : undefined}>
        {m.name}
      </Text>
      <span
        aria-hidden="true"
        style={{
          display: 'flex',
          height: '8px',
          borderRadius: 'var(--radius-full)',
          overflow: 'hidden',
          background: m.low ? 'var(--color-accent-tint)' : 'var(--color-mist)',
          boxShadow: m.low ? 'inset 0 0 0 1.5px var(--color-accent)' : undefined,
        }}
      >
        <span style={{ width: pct + '%', background: 'var(--color-accent)' }} />
        {m.climbing ? <span style={{ width: Math.max(12, 40 - pct * 0.3) + '%', background: CLIMB }} /> : null}
      </span>
      <Text variant="strong" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        {m.perWeek}
      </Text>
    </button>
  );
}

function MuscleSheet({ m, v, onClose }: { m: CoachMuscle | null; v: PlannerVals; onClose: () => void }) {
  const [pick, setPick] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState<{ name: string; entryIds: string[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const idea = m?.ideas[pick] ?? null;
  const target = m?.target ?? null;

  useEffect(() => {
    setPick(0);
    setAdded(null);
    setProblem(null);
  }, [m?.name]);

  // How many upcoming sessions of that workout would get it.
  const targetWorkout = target?.workout;
  const ideaName = idea?.name;
  useEffect(() => {
    setCount(null);
    if (!targetWorkout || !ideaName) return;
    let live = true;
    db.upcomingOfWorkoutNamed(targetWorkout, isoOf(new Date()), ideaName)
      .then((list) => live && setCount(list.filter((x) => !x.has).length))
      .catch(() => live && setCount(0));
    return () => {
      live = false;
    };
  }, [targetWorkout, ideaName]);

  const add = async () => {
    if (!target || !idea) return;
    setSaving(true);
    setProblem(null);
    const today = isoOf(new Date());
    let entryIds: string[] = [];
    const done = await v.coachSave(async () => {
      const [list, found] = await Promise.all([db.upcomingOfWorkoutNamed(target.workout, today, idea.name), db.spellbookExercise(idea.name)]);
      if (!found) throw new Error('not in the Spellbook');
      entryIds = list.filter((x) => !x.has).map((x) => x.entryId);
      await db.addToSessions(found, entryIds, today);
    });
    setSaving(false);
    if (done) setAdded({ name: idea.name, entryIds });
    else setProblem('That didn’t save. Check your connection and try again.');
  };

  const undo = async () => {
    if (!added) return;
    const done = await v.coachSave(() => db.removeFromSessions(added.name, added.entryIds, isoOf(new Date())));
    if (done) setAdded(null);
  };

  const canAdd = !!m?.low && !!idea && !!target && !added;
  return (
    <Dialog
      open={!!m}
      onClose={() => !saving && onClose()}
      variant="sheet"
      size="sm"
      title={m?.name ?? ''}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={onClose} disabled={saving}>
            {canAdd ? 'Not now' : 'Close'}
          </Button>
          {canAdd ? (
            <Button tone="primary" size="md" onClick={add} disabled={saving || !count}>
              {saving ? 'Adding…' : count ? `Add to ${plural(count, 'workout')}` : count === 0 ? 'Already there' : 'Add'}
            </Button>
          ) : null}
        </>
      }
    >
      {m ? (
        <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            {m.line}
            {m.climbing ? ' Climbing works it too.' : ''}
            {m.stretched ? ` Stretched in ${plural(m.stretched, 'session')}.` : ''}
          </Text>
          {m.fedBy.length ? (
            <div>
              <Text variant="micro" as="p" tone="muted" style={{ margin: 0 }}>
                What worked it
              </Text>
              <ul style={{ listStyle: 'none', margin: 'var(--space-1) 0 0', padding: 0 }}>
                {m.fedBy.map((f) => (
                  <li key={f.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)', padding: 'var(--space-2) 0', borderTop: '1px solid var(--color-line)' }}>
                    <Text variant="body">{f.name}</Text>
                    <Text variant="body" tone="muted" style={{ whiteSpace: 'nowrap' }}>
                      {f.sets}
                    </Text>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {m.low && !added ? (
            m.ideas.length && target ? (
              <div role="radiogroup" aria-label={`Add one to ${target.workout}`}>
                <Text variant="micro" as="p" tone="muted" style={{ margin: 0 }}>
                  Add one to {target.workout}
                </Text>
                {m.ideas.map((x, k) => (
                  <label
                    key={x.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-3)',
                      minHeight: '44px',
                      padding: 'var(--space-2)',
                      marginTop: 'var(--space-1)',
                      borderRadius: 'var(--radius-md)',
                      background: k === pick ? 'var(--color-accent-tint)' : undefined,
                      cursor: 'pointer',
                    }}
                  >
                    <input type="radio" name="coach-add" checked={k === pick} onChange={() => setPick(k)} style={{ accentColor: 'var(--color-accent)', width: '18px', height: '18px' }} />
                    <span style={{ minWidth: 0 }}>
                      <Text variant="strong" as="span" style={{ display: 'block' }}>
                        {x.name}
                      </Text>
                      <Text variant="small" tone="muted" as="span" style={{ display: 'block' }}>
                        {[x.sets, x.equipment && x.equipment.length ? x.equipment.join(', ') : 'Bodyweight'].filter(Boolean).join(' · ')}
                      </Text>
                    </span>
                  </label>
                ))}
                <Text variant="small" as="p" tone="muted" style={{ margin: 'var(--space-2) 0 0' }}>
                  It goes at the end of {target.workout} in every upcoming one, from {shortDate(target.date)}. Workouts you’ve done keep what
                  they had.
                </Text>
              </div>
            ) : (
              <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
                {m.ideas.length ? 'No upcoming workout works this area yet.' : 'Nothing in your Spellbook works it yet.'}
              </Text>
            )
          ) : null}
          {added ? (
            <Callout tone="success">
              <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
                Added {added.name} to {plural(added.entryIds.length, 'workout')}.
                <Button tone="neutral" variant="ghost" size="sm" onClick={undo}>
                  Undo
                </Button>
              </span>
            </Callout>
          ) : null}
          {problem ? (
            <Callout tone="danger" role="alert">
              {problem}
            </Callout>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <SectionLabel as="h2" label={title} aside={aside} tone="ink" />
      <Card style={{ marginTop: 'var(--space-2)' }}>{children}</Card>
    </section>
  );
}

function Muscles({ c, v }: { c: Coach; v: PlannerVals }) {
  const [open, setOpen] = useState<string | null>(null);
  const m = open ? c.muscle(open) : null;
  return (
    <Section title="Muscles" aside="Sets a week, last 4 weeks">
      {!c.hasSets ? (
        <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
          Finish a lifting workout and the sets each muscle got show up here.
        </Text>
      ) : (
        <>
          {c.areas.map((a, i) => (
            <div key={a.area} style={{ marginTop: i ? 'var(--space-3)' : 0 }}>
              <Text variant="micro" as="h3" tone="muted" style={{ margin: 0 }}>
                {a.area}
              </Text>
              {a.muscles.map((mm) => (
                <MuscleRow key={mm.name} m={mm} onOpen={() => setOpen(mm.name)} />
              ))}
            </div>
          ))}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2) var(--space-4)', marginTop: 'var(--space-3)', alignItems: 'center' }}>
            <Text variant="small" tone="muted">
              <span aria-hidden="true" style={{ display: 'inline-block', width: '14px', height: '8px', borderRadius: '3px', marginRight: '5px', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', background: 'var(--color-accent-tint)' }} />
              Could use more: under 3 sets a week
            </Text>
            {c.climbs ? (
              <Text variant="small" tone="muted">
                <span aria-hidden="true" style={{ display: 'inline-block', width: '14px', height: '8px', borderRadius: '3px', marginRight: '5px', background: CLIMB }} />
                Climbing
              </Text>
            ) : null}
          </div>
          {c.climbLine ? (
            <Text variant="small" as="p" tone="muted" style={{ margin: 'var(--space-2) 0 0' }}>
              {c.climbLine}
            </Text>
          ) : null}
        </>
      )}
      <MuscleSheet m={m} v={v} onClose={() => setOpen(null)} />
    </Section>
  );
}

function Lifts({ c }: { c: Coach }) {
  return (
    <Section title="Lifts" aside="First to latest, last 4 weeks">
      {c.lifts.length ? (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {c.lifts.map((l, i) => {
            const row = (
              <>
                <Text variant="body" weight="semibold" style={{ flex: 1, minWidth: 0 }}>
                  {l.name}
                </Text>
                <Text variant="body" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                  {l.span}
                </Text>
                <Text variant="strong" style={{ minWidth: '3em', textAlign: 'right', whiteSpace: 'nowrap', color: l.up ? 'var(--color-teal-deep)' : 'var(--color-slate)' }}>
                  {l.change}
                </Text>
                {l.open ? <ChevronRight color="var(--color-slate)" size={14} /> : null}
              </>
            );
            const style = { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minHeight: '44px', borderTop: i ? '1px solid var(--color-line)' : undefined } as const;
            return (
              <li key={l.name}>
                {l.open ? (
                  <button type="button" onClick={l.open} style={{ ...style, width: '100%', padding: 0, border: 0, borderTop: style.borderTop, background: 'none', cursor: 'pointer', color: 'inherit', font: 'inherit', textAlign: 'left' }}>
                    {row}
                  </button>
                ) : (
                  <div style={style}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
          Lifts with a weight show up here once you’ve done them twice in four weeks.
        </Text>
      )}
    </Section>
  );
}

// How hard each week felt, which way it's heading, and a lighter week whenever you want one: the coach suggests one
// when effort keeps climbing, but this button doesn't wait for a check-in or use a coach request.
function Effort({ c, v }: { c: Coach; v: PlannerVals }) {
  const today = isoOf(new Date());
  const [marks, setMarks] = useState<db.LighterMark[]>([]);
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState<LighterApplied | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setMarks(readLighter());
    db.lighterWeeks()
      .then((list) => {
        if (!live || !list) return;
        setMarks(list);
        writeLighter(list);
      })
      .catch(() => undefined);
    const sync = () => setMarks(readLighter());
    window.addEventListener(LIGHTER_EVENT, sync);
    return () => {
      live = false;
      window.removeEventListener(LIGHTER_EVENT, sync);
    };
  }, []);

  const known = c.effort.filter((w) => w.avg != null).map((w) => w.avg as number);
  let climbing = 0;
  for (let k = c.effort.length - 1; k > 0; k--) {
    const a = c.effort[k].avg;
    const b = c.effort[k - 1].avg;
    if (a == null || b == null || a <= b) break;
    climbing++;
  }
  const trend =
    known.length < 2
      ? ''
      : climbing >= 2
        ? `Up ${climbing} weeks running.`
        : known[known.length - 1] > known[known.length - 2]
          ? 'Up a little from last week.'
          : known[known.length - 1] < known[known.length - 2]
            ? 'Down from last week.'
            : 'Steady.';
  const ahead = marks.find((m) => m.to >= today);
  const since = weeksSince(marks, today);
  const last = ahead
    ? `${rangeText(ahead.from, ahead.to)} is a lighter week.`
    : since == null
      ? 'You haven’t had a lighter week yet.'
      : since === 0
        ? 'Your last lighter week just ended.'
        : `Your last lighter week was ${plural(since, 'week')} ago.`;

  const undo = async () => {
    if (!applied) return;
    setUndoing(true);
    setProblem(null);
    const done = await undoLighter(v.coachSave, applied);
    setUndoing(false);
    if (done) setApplied(null);
    else setProblem('That didn’t undo. Check your connection and try again.');
  };

  return (
    <Section title="Effort" aside="Average, 1 easy to 5 all-out">
      {c.hasEffort ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'var(--space-3)', alignItems: 'end' }}>
          {c.effort.map((w) => (
            <div key={w.label} style={{ textAlign: 'center' }}>
              <span
                aria-hidden="true"
                style={{ display: 'block', height: (w.avg ?? 0) * 14 + 'px', minHeight: w.avg ? 0 : '2px', background: w.avg ? 'var(--color-periwinkle)' : 'var(--color-line)', borderRadius: '6px 6px 0 0' }}
              />
              <Text variant="strong" as="span" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                {w.avg ?? '–'}
              </Text>
              <Text variant="small" tone="muted" as="span" style={{ display: 'block' }}>
                {w.label}
              </Text>
            </div>
          ))}
        </div>
      ) : (
        <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
          Write how hard a workout felt in the Chronicle and each week’s average shows up here.
        </Text>
      )}
      <Text variant="body" as="p" tone="slate" style={{ margin: 'var(--space-4) 0 0' }}>
        {trend ? trend + ' ' : ''}
        {last}
      </Text>
      <div aria-live="polite" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)', marginTop: 'var(--space-3)' }}>
        {applied ? (
          <>
            <Text variant="body" weight="semibold" style={{ color: 'var(--color-accent-deep)' }}>
              Made {plural(applied.count, 'workout')} lighter
            </Text>
            <Button tone="neutral" variant="ghost" size="sm" onClick={undo} disabled={undoing}>
              {undoing ? 'Undoing…' : 'Undo'}
            </Button>
          </>
        ) : ahead ? null : (
          <Button tone="secondary" size="md" fullWidth onClick={() => setOpen(true)}>
            Take a lighter week
          </Button>
        )}
      </div>
      {problem ? (
        <Callout tone="danger" role="alert" style={{ marginTop: 'var(--space-3)' }}>
          {problem}
        </Callout>
      ) : null}
      <LighterWeekSheet
        open={open}
        onClose={() => setOpen(false)}
        save={v.coachSave}
        why="Same workouts on the same days, just easier, so your body can catch up. Nothing else in your plan moves."
        onDone={(a) => {
          setApplied(a);
          setOpen(false);
        }}
      />
    </Section>
  );
}

function Past() {
  const [past, setPast] = useState<PastCheckIn[] | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/coach?past=1&today=' + isoOf(new Date()), { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ state: string; past?: PastCheckIn[] }>)
      .then((r) => live && setPast(r.state === 'ok' ? r.past ?? [] : []))
      .catch(() => live && setPast([]));
    return () => {
      live = false;
    };
  }, []);
  if (!past || !past.length) return null;
  return (
    <Section title="Past check-ins">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {past.map((p, i) => {
          const applied = readApplied(p.weekStart);
          const hidden = readHidden(p.weekStart);
          return (
            <li key={p.weekStart} style={{ padding: 'var(--space-3) 0', borderTop: i ? '1px solid var(--color-line)' : undefined }}>
              <Text variant="micro" as="p" tone="muted" style={{ margin: 0 }}>
                Week of {shortDate(p.weekStart)}
              </Text>
              {p.headline ? (
                <Text variant="strong" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
                  {p.headline}
                </Text>
              ) : null}
              <ul style={{ listStyle: 'none', margin: 'var(--space-1) 0 0', padding: 0 }}>
                {p.suggestions.map((s, k) => (
                  <li key={k}>
                    <Text variant="small" tone="slate">
                      {LABELS[s.kind] ?? 'Suggestion'}
                      {s.exercise ? ' · ' + s.exercise : s.workout ? ' · ' + s.workout : ''}
                      {' — '}
                      {applied[k] ? applied[k].text : hidden.includes(k) ? 'set aside' : s.kind === 'keep' ? 'kept' : 'not changed'}
                    </Text>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Progress, under the check-in: Lifts, how far each lift has come. */
export function CoachLifts({ v }: { v: PlannerVals }) {
  return v.coach ? <Lifts c={v.coach} /> : null;
}

/** Progress, after What you stuck with: Muscles (what you're missing) and Effort, with Take a lighter week. */
export function CoachBalance({ v }: { v: PlannerVals }) {
  const c = v.coach;
  if (!c) return null;
  return (
    <>
      <Muscles c={c} v={v} />
      <Effort c={c} v={v} />
    </>
  );
}

/** Progress, at the bottom: earlier weeks' check-ins, while the coach is on. */
export function PastCheckIns() {
  return vendorOn('coach') ? <Past /> : null;
}
