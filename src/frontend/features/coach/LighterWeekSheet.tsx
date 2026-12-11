'use client';
// The lighter week sheet: which week, how light, and every lift that changes, before and after. One tap saves it.
// Opened from the coach's "Lighter week" suggestion (on that week, with the choices still there) and from Take a
// lighter week on the Coach page. Lifts drop one set (never under 2) and, by default, go to about two-thirds the weight;
// everything else in the week stays as it is. The week after is untouched, so it's already back to the plan.
import { useEffect, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { SegmentedControl } from '@moonshot/design-system/segmented-control';
import { Text } from '@moonshot/design-system/typography';
import { isoOf } from '@/frontend/shared/helpers';
import * as db from '@/frontend/data/plannerData';
import { nextWeek, rangeText, readLighter, restOfWeek, shortDay, writeLighter } from '@/frontend/shared/lighterWeek';

type Which = 'rest' | 'next';

/** What was saved, and what Undo needs to put it back. */
export type LighterApplied = { from: string; to: string; markId: string | null; undo: db.LighterPatches; count: number };

const plural = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');

/** Saves a lighter week's changes and notes it for the coach. False when the changes didn't save. */
export async function saveLighter(
  save: (write: () => Promise<unknown>) => Promise<boolean>,
  plan: db.LighterPlan,
): Promise<LighterApplied | null> {
  const today = isoOf(new Date());
  const done = await save(() => db.patchLighter(db.lighterPatches(plan), today));
  if (!done) return null;
  const markId = await db.markLighterWeek(plan.from, plan.to, plan.mode).catch(() => null);
  if (markId) writeLighter([{ id: markId, from: plan.from, to: plan.to }, ...readLighter().filter((m) => m.id !== markId)]);
  return { from: plan.from, to: plan.to, markId, undo: db.lighterUndo(plan), count: plan.sessions.length };
}

/** Puts a lighter week's workouts back as they were. False when that didn't save. */
export async function undoLighter(save: (write: () => Promise<unknown>) => Promise<boolean>, a: LighterApplied): Promise<boolean> {
  const done = await save(() => db.patchLighter(a.undo, isoOf(new Date())));
  if (!done) return false;
  if (a.markId) {
    await db.unmarkLighterWeek(a.markId).catch(() => undefined);
    writeLighter(readLighter().filter((m) => m.id !== a.markId));
  }
  return true;
}

export function LighterWeekSheet({
  open,
  onClose,
  onDone,
  save,
  startOn,
  why,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (a: LighterApplied) => void;
  save: (write: () => Promise<unknown>) => Promise<boolean>;
  /** The Monday of the week the coach picked, if it did. */
  startOn?: string | null;
  /** The coach's reason, shown on top. */
  why?: string;
}) {
  const today = isoOf(new Date());
  const weeks = { rest: restOfWeek(today), next: nextWeek(today) };
  const [which, setWhich] = useState<Which>('next');
  const [mode, setMode] = useState<db.LighterMode>('full');
  const [plan, setPlan] = useState<db.LighterPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Each time it opens: the coach's week if it named this one, else next week; two-thirds weight and a set fewer.
  useEffect(() => {
    if (!open) return;
    setWhich(startOn && startOn <= weeks.rest.to ? 'rest' : 'next');
    setMode('full');
    setProblem(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startOn]);

  const range = weeks[which];
  useEffect(() => {
    if (!open) return;
    let live = true;
    setPlan(null);
    setFailed(false);
    db.lighterPlan(range.from, range.to, mode, today)
      .then((p) => live && setPlan(p))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, which, mode]);

  const confirm = async () => {
    if (!plan || !plan.sessions.length) return;
    setSaving(true);
    setProblem(null);
    const a = await saveLighter(save, plan);
    setSaving(false);
    if (!a) {
      setProblem('That didn’t save. Check your connection and try again.');
      return;
    }
    onDone(a);
  };

  const count = plan?.sessions.length ?? 0;
  const lifts = plan ? plan.sessions.reduce((n, s) => n + s.changes.length, 0) : 0;

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      variant="sheet"
      size="sm"
      title={'Make ' + rangeText(range.from, range.to) + ' lighter'}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={onClose} disabled={saving}>
            {plan && !count ? 'Close' : 'Not now'}
          </Button>
          {count ? (
            <Button tone="primary" size="md" onClick={confirm} disabled={saving}>
              {saving ? 'Saving…' : `Make ${plural(count, 'workout')} lighter`}
            </Button>
          ) : null}
        </>
      }
    >
      <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
        {why ? (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            {why}
          </Text>
        ) : null}
        <div>
          <Text variant="micro" as="p" tone="muted" style={{ margin: '0 0 var(--space-1)' }}>
            Which week
          </Text>
          <SegmentedControl<Which>
            label="Which week"
            tone="quiet"
            size="sm"
            fullWidth
            equalWidth
            wrap
            value={which}
            onChange={setWhich}
            options={[
              { value: 'rest', label: 'Rest of this week' },
              { value: 'next', label: 'Next week · ' + rangeText(weeks.next.from, weeks.next.to) },
            ]}
          />
        </div>
        <div>
          <Text variant="micro" as="p" tone="muted" style={{ margin: '0 0 var(--space-1)' }}>
            How light
          </Text>
          <SegmentedControl<db.LighterMode>
            label="How light"
            tone="quiet"
            size="sm"
            fullWidth
            equalWidth
            wrap
            value={mode}
            onChange={setMode}
            options={[
              { value: 'sets', label: 'One set fewer' },
              { value: 'full', label: '⅔ weight, one set fewer' },
            ]}
          />
        </div>

        {failed ? (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Your workouts couldn’t be read just now. Try again in a moment.
          </Text>
        ) : !plan ? (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Looking at that week’s workouts…
          </Text>
        ) : !count ? (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            {plan.same.length
              ? 'Nothing to make lighter that week: it only has workouts that stay the same (' + plan.same.join(', ') + ').'
              : 'There are no lifting workouts left that week.'}
          </Text>
        ) : (
          <>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {plan.sessions.map((s) => (
                <li key={s.entryId} style={{ padding: 'var(--space-2) 0', borderTop: '1px solid var(--color-line)' }}>
                  <Text variant="strong" as="p" style={{ margin: 0 }}>
                    {shortDay(s.date, true)} · {s.workout}
                  </Text>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {s.changes.map((c) => (
                      <li
                        key={c.name}
                        style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 var(--space-3)' }}
                      >
                        <Text variant="small" tone="slate">
                          {c.name}
                        </Text>
                        <Text variant="small" tone="ink" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          <s style={{ color: 'var(--color-muted)' }}>{c.before}</s> → <b>{c.after}</b>
                        </Text>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <Text variant="small" as="p" tone="slate" style={{ margin: 0 }}>
              {plural(lifts, 'lift')} in {plural(count, 'workout')}.{' '}
              {plan.same.length ? plan.same.join(', ') + ' stay the same, and so do timed holds. ' : 'Timed holds stay the same. '}
              The week after goes back to your plan.
            </Text>
          </>
        )}
        {problem ? (
          <Callout tone="danger" role="alert">
            {problem}
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
