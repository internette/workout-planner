'use client';

import { useEffect, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Sparkle } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Readiness is read once per visit wherever Move up can show, so the Day view and the Finish sheet don't wait for
 * Progress to be opened. */
export function useChecks(v: PlannerVals) {
  useEffect(() => {
    if (!v.checksLoaded) void v.loadChecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** "Moved up to slow lowers." with Undo, until you leave. */
function MovedUp({ v }: { v: PlannerVals }) {
  const [busy, setBusy] = useState(false);
  const m = v.movedUp;
  if (!m) return null;
  const undo = async () => {
    setBusy(true);
    await v.undoMoveUp();
    setBusy(false);
  };
  return (
    <Callout
      tone="success"
      icon={<Sparkle size={14} />}
      action={
        <Button tone="secondary" variant="ghost" size="sm" onClick={undo} disabled={busy}>
          Undo
        </Button>
      }
    >
      {m.text}
    </Callout>
  );
}

/**
 * The Day view's Move up (docs/specs/progress.md, Readiness, rule 24): on the next workout that holds a ready step,
 * what changes, with Move up and Not today. After Move up, the change with Undo, until you leave the day.
 * `entryIds` are the day's workouts.
 */
export function MoveUpCard({ v, entryIds }: { v: PlannerVals; entryIds: string[] }) {
  useChecks(v);
  const iso = 'day:' + entryIds.join('|');
  const [busy, setBusy] = useState(false);
  // Undo lasts until you leave the day.
  useEffect(() => () => void v.clearMovedUp(iso), [iso]); // eslint-disable-line react-hooks/exhaustive-deps
  if (v.movedUp && v.movedUp.where === iso) return <div style={{ marginTop: 'var(--space-4)' }}><MovedUp v={v} /></div>;
  const offer = (v.moveUpOffers ?? []).find((o) => entryIds.includes(o.entryId));
  if (!offer) return null;
  const go = async () => {
    setBusy(true);
    await v.moveUp(offer.checkId, offer.iso, iso);
    setBusy(false);
  };
  return (
    <Card as="section" variant="tint" pad="sm" aria-label={offer.title} style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" as="div" tone="accent">
        Readiness
      </Text>
      <Text variant="strong" as="h2" tone="ink" style={{ margin: 'var(--space-1) 0 0' }}>
        {offer.title}
      </Text>
      <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 var(--space-3)' }}>
        {offer.line}
      </Text>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
        <Button tone="neutral" variant="ghost" size="md" onClick={() => v.notToday(offer.checkId, offer.iso)} disabled={busy}>
          Not today
        </Button>
        <Button tone="primary" size="md" onClick={go} disabled={busy}>
          Move up
        </Button>
      </div>
    </Card>
  );
}

/**
 * The Finish sheet's readiness news (rule 23): "You're ready for slow lowers", why, and Move up next pull day or Not
 * yet; or one line for a check that got closer.
 */
export function FinishReadiness({ v }: { v: PlannerVals }) {
  useChecks(v);
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState(false);
  // Undo lasts until the sheet closes.
  useEffect(() => () => void v.clearMovedUp('finish'), []); // eslint-disable-line react-hooks/exhaustive-deps
  const news = v.finishReadiness;
  if (v.movedUp && v.movedUp.where === 'finish') return <div style={{ marginTop: 'var(--space-4)' }}><MovedUp v={v} /></div>;
  if (!news) return null;
  const r = news.ready;
  const offer = r?.offer ?? null;
  const go = async () => {
    if (!offer) return;
    setBusy(true);
    await v.moveUp(offer.checkId, offer.iso, 'finish');
    setBusy(false);
  };
  return (
    <div style={{ marginTop: 'var(--space-4)' }}>
      {r ? (
        <Card variant="tint" pad="sm" aria-label={r.title}>
          <Text variant="micro" as="div" tone="accent">
            Ready
          </Text>
          <Text variant="strong" as="p" tone="ink" style={{ margin: 'var(--space-1) 0 0' }}>
            {r.title}
          </Text>
          <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 0' }}>
            {r.why}
          </Text>
          {offer && answered ? (
            <Text variant="small" as="p" tone="muted" style={{ margin: 'var(--space-2) 0 0' }}>
              {'We’ll ask again on your next ' + offer.workout.charAt(0).toLowerCase() + offer.workout.slice(1) + '.'}
            </Text>
          ) : offer ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
              <Button
                tone="neutral"
                variant="ghost"
                size="md"
                disabled={busy}
                onClick={() => setAnswered(true)}
              >
                Not yet
              </Button>
              <Button tone="primary" size="md" onClick={go} disabled={busy}>
                {'Move up next ' + offer.workout.charAt(0).toLowerCase() + offer.workout.slice(1)}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}
      {news.also ? (
        <Text variant="small" as="p" tone="slate" style={{ margin: r ? 'var(--space-3) 0 0' : 0 }}>
          {news.also}
        </Text>
      ) : null}
    </div>
  );
}
