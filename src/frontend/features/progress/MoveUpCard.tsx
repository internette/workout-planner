'use client';

import { useEffect, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Checklist } from '@moonshot/design-system/checklist';
import { Sparkle } from '@moonshot/design-system/icons';
import { Stepper } from '@moonshot/design-system/stepper';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { moveUpPlace, showsMoveUp } from '@moonshot/core/readiness/moveUp';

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
        <Button tone="secondary" variant="link" size="sm" onClick={undo} disabled={busy}>
          Undo
        </Button>
      }
    >
      {m.text}
    </Callout>
  );
}

/** The Day view's key for Move up and its Undo: the day's workouts. Undo lasts until you leave the day, so leaving it
 * (the workouts change) clears it. */
export function useMoveUpDay(v: PlannerVals, entryIds: string[]) {
  useChecks(v);
  const day = 'day:' + entryIds.join('|');
  useEffect(() => () => void v.clearMovedUp(day), [day]); // eslint-disable-line react-hooks/exhaustive-deps
  return day;
}

/** Whether a workout has Move up (or its Undo) to show, so its card only makes room when it does. */
export const hasMoveUp = (v: PlannerVals, day: string, entryId: string) => showsMoveUp(v.moveUpOffers ?? [], v.movedUp?.where, day, entryId);

/**
 * Move up inside the workout it changes (docs/specs/progress.md, Readiness, rule 24): on the next workout that holds a
 * ready step, what changes, with Move up and Not today. After Move up, the change with Undo, until you leave the day.
 * `day` comes from useMoveUpDay; `entryId` is this workout.
 */
export function MoveUpInline({ v, day, entryId }: { v: PlannerVals; day: string; entryId: string }) {
  const [busy, setBusy] = useState(false);
  const where = moveUpPlace(day, entryId);
  if (v.movedUp && v.movedUp.where === where) return <div style={{ marginTop: 'var(--space-4)' }}><MovedUp v={v} /></div>;
  const offer = (v.moveUpOffers ?? []).find((o) => o.entryId === entryId);
  if (!offer) return null;
  const go = async () => {
    setBusy(true);
    await v.moveUp(offer.checkId, offer.iso, where);
    setBusy(false);
  };
  return (
    <Card as="section" variant="tint" pad="sm" aria-label={offer.title} style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" as="div" tone="accent">
        Readiness
      </Text>
      <Text variant="strong" as="h3" tone="ink" style={{ margin: 'var(--space-1) 0 0' }}>
        {offer.title}
      </Text>
      <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 var(--space-3)' }}>
        {offer.line}
      </Text>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
        <Button tone="neutral" variant="ghost" size="md" onClick={() => v.notToday(offer.checkId, offer.iso)} disabled={busy}>
          Not today
        </Button>
        <Button tone="secondary" size="md" onClick={go} disabled={busy}>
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
              <Button tone="secondary" size="md" onClick={go} disabled={busy}>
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

/** A Trial's Finish sheet (rule 28): its quick checks to answer, then each test as Passed or Not yet. */
export function FinishTrial({ v }: { v: PlannerVals }) {
  useChecks(v);
  const t = v.finishTrial;
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, number> | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  if (!t) return null;
  const textOf = (id: string, now: number) => values[id] ?? String(now);
  const asking = t.quick.length > 0 && !saved;
  const save = async () => {
    const answers: Record<string, number> = {};
    t.quick.forEach((q) => {
      const n = Number(textOf(q.id, q.now));
      if (Number.isFinite(n)) answers[q.id] = n;
    });
    setBusy(true);
    const ok = await v.saveTrialAnswers(t.checkId, answers);
    setBusy(false);
    if (ok) setSaved(answers);
    setProblem(ok ? '' : 'That didn’t save. Try again once you’re back online.');
  };
  const r = t.results(saved ?? {});
  return (
    <Card variant="tint" pad="sm" aria-label={t.name} style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" as="div" tone="accent">
        {t.name}
      </Text>
      {asking ? (
        <>
          <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 var(--space-3)' }}>
            {'One last part: how did ' + (t.quick.length === 1 ? 'this' : 'these') + ' go today?'}
          </Text>
          {t.quick.map((q) => {
            const text = textOf(q.id, q.now);
            const n = Number(text);
            const step = (d: number) => setValues({ ...values, [q.id]: String(Math.max(0, Math.round(((Number.isFinite(n) ? n : 0) + d) * 10) / 10)) });
            const unit = q.unit ? ' ' + q.unit : '';
            return (
              <div key={q.id} style={{ marginBottom: 'var(--space-3)' }}>
                <Stepper
                  value={text}
                  onChange={(x) => setValues({ ...values, [q.id]: x.replace(/[^\d.]/g, '') })}
                  onLess={() => step(-1)}
                  onMore={() => step(1)}
                  label={q.question}
                  lessLabel={'1' + unit + ' less'}
                  moreLabel={'1' + unit + ' more'}
                  unit={q.unit || undefined}
                  inputMode="decimal"
                />
              </div>
            );
          })}
          {problem ? (
            <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: '0 0 var(--space-2)' }}>
              {problem}
            </Text>
          ) : null}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button tone="secondary" size="md" onClick={save} disabled={busy}>
              Save answers
            </Button>
          </div>
        </>
      ) : (
        <>
          <Text variant="strong" as="p" tone="ink" role="status" style={{ margin: 'var(--space-1) 0 var(--space-2)' }}>
            {r.headline}
          </Text>
          <Checklist
            variant="compact"
            aria-label={'How ' + t.name + ' went'}
            items={r.tests.map((x) => ({ id: x.id, state: x.passed ? 'met' : 'open', title: x.title, detail: x.line, note: x.passed ? 'Passed' : 'Not yet' }))}
          />
          <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-2) 0 0' }}>
            {r.note}
          </Text>
        </>
      )}
    </Card>
  );
}
