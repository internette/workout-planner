'use client';
// Make this change's sheet (docs/specs/coach.md, rule 5): the before and after (each week's, when the plan steps up
// week by week), which upcoming workouts it changes, and one more tap to save. Used for the coach's suggestions on
// Progress and for a change an assistant sent (docs/specs/assistant-plans.md, rule 50).
import type { ReactNode } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { Text } from '@moonshot/design-system/typography';
import { plural } from '@moonshot/core/helpers';
import type { Plan, Suggestion } from '@moonshot/core/coach/checkIn';

/** "Jan 8", or "Thu, Jan 8" with the weekday. */
export const dayText = (iso: string, weekday = false) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), month: 'short', day: 'numeric' });
};

/** The sheet's title: the workout to move, the exercise to add, or the exercise that changes. */
export const sheetTitle = (s: Suggestion) =>
  s.kind === 'move_day' ? s.workout ?? 'Move a day' : s.kind === 'add' ? 'Add ' + (s.change?.new_exercise ?? 'an exercise') : s.exercise ?? 'Make this change';

/** What the sheet's main button says. */
export const confirmLabel = (p: Plan) =>
  p.kind === 'move' ? 'Move it' : p.kind === 'add' ? `Add to ${plural(p.entryIds.length, 'workout')}` : p.kind === 'exercise' ? `Change ${plural(p.count, 'workout')}` : '';

export function ChangeSheet({ open, title, aside, plan: p, lighter, saving, problem, onClose, onConfirm, cancelLabel, onCancel, extra }: {
  open: boolean;
  title: string;
  /** Beside the title: who sent it ("from Claude"). */
  aside?: string;
  /** What it will do; null while it's still being worked out. */
  plan: Plan | null;
  /** A lighter change: the week-by-week line says the plan goes down. */
  lighter: boolean;
  saving: boolean;
  problem: string | null;
  onClose: () => void;
  onConfirm: () => void;
  cancelLabel: string;
  /** The grey button, when it does more than close (Don’t keep it); else it closes. */
  onCancel?: () => void;
  /** More under the plan, such as the assistant's reason and its link. */
  extra?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      variant="sheet"
      size="sm"
      title={title}
      aside={aside}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={onCancel ?? onClose} disabled={saving}>
            {cancelLabel}
          </Button>
          {p && p.kind !== 'none' ? (
            <Button tone="primary" size="md" onClick={onConfirm} disabled={saving}>
              {saving ? 'Saving…' : confirmLabel(p)}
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
                {lighter ? 'Every week goes down ' : 'Every week goes up '}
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
      {extra}
      {problem ? (
        <Callout tone="danger" role="alert">
          {problem}
        </Callout>
      ) : null}
    </div>
    </Dialog>
  );
}
