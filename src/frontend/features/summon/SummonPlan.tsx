'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Dialog } from '@moonshot/design-system/dialog';
import { Sparkle } from '@moonshot/design-system/icons';
import { WorkoutIcon } from '@/frontend/shared/icons';
import { IconTile } from '@moonshot/design-system/icon-tile';
import { Text } from '@moonshot/design-system/typography';
import { vars } from '@moonshot/design-system/colors';
import { shortDate, type PlanDraft, type PlanWorkout } from '@moonshot/core/planDraft';
import { ASSISTANTS, askUrl, cardTitle, changeOf, changeWith, countLabel, planIcon, planMeta, planTag, planWeeks, reviewLine, senderName, type Who } from '@moonshot/core/assistant/planCard';
import { discardPlanDraft, latestPlanDraft } from '@/frontend/data/plannerData';
import { vendorOn } from '@/shared/vendors';
import { plural } from '@moonshot/core/helpers';
import type { ProgramDraft } from '@moonshot/core/programDraft';
import { draftShape } from '@/frontend/shared/programFromDraft';
import { AssistantProgram } from './AssistantProgram';
import { changeLine } from '@moonshot/core/coach/assistantChange';
import type { Plan, Suggestion } from '@moonshot/core/coach/checkIn';
import { ChangeSheet, dayText, sheetTitle } from '@/frontend/features/coach/ChangeSheet';

// A plan from Claude or ChatGPT: the assistant sends it through Moonshot's connector (backend/api/mcp.ts, at /api/mcp)
// as a draft, and it shows here as a card, to look over before anything goes on the calendar.

// Those switched on in vendors.config.ts; ChatGPT also needs its own Auth0 application's Client ID to sign in.
const AVAILABLE: Who[] = (['claude', 'chatgpt'] as const).filter(
  (w) => vendorOn(w) && (w === 'claude' || !!process.env.NEXT_PUBLIC_CHATGPT_OAUTH_CLIENT_ID),
);

/** Whether any assistant can send plans. When not, the planner leaves this out entirely. */
export const SUMMON_ON = AVAILABLE.length > 0;
const openChat = (d: PlanDraft) => window.open(askUrl(d, AVAILABLE), '_blank', 'noopener,noreferrer');

/** A whole program an assistant sent (rule 45) rather than dated workouts. */
const programOf = (d: PlanDraft): ProgramDraft | null => d.plan?.program ?? null;
/** "Ski Season Strong · 6 weeks, 3 days a week". */
const programLine = (p: ProgramDraft) => {
  const shape = draftShape(p);
  return `${p.name} · ${plural(shape.weeks, 'week')}, ${shape.days} ${shape.days === 1 ? 'day' : 'days'} a week`;
};

export function SummonPlan({ onAdd, adding, onKeepProgram, keeping, changePlan, onApplyChange }: {
  onAdd: (draft: PlanDraft) => Promise<boolean> | undefined;
  adding: boolean;
  /** Keeps a program an assistant sent, with its draft's id (rules 47 and 48). */
  onKeepProgram: (program: ProgramDraft, start: boolean, draftId: string) => Promise<boolean> | undefined;
  keeping: boolean;
  /** What a change would do to the plan as it is now (rule 51). */
  changePlan: (s: Suggestion) => Plan;
  onApplyChange: (draft: PlanDraft, s: Suggestion, p: Plan) => Promise<boolean> | undefined;
}) {
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [waiting, setWaiting] = useState<PlanDraft | null>(null);
  const [problem, setProblem] = useState('');
  // Plans added or let go in this visit. Adding goes through the save queue, so for a moment after it the database
  // still calls the plan a draft; without this the card would come straight back.
  const decided = useRef(new Set<string>());

  // A draft waiting (sent while Moonshot was closed, or on another device) shows as a card.
  const check = useCallback(async () => {
    try {
      const d = await latestPlanDraft();
      return d && !decided.current.has(d.id) ? d : null;
    } catch {
      return null;
    }
  }, []);
  useEffect(() => {
    let live = true;
    const look = () => void check().then((d) => live && setWaiting(d));
    look();
    // Coming back from the assistant's tab is the moment a new plan is most likely.
    const onFocus = () => document.visibilityState === 'visible' && look();
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [check, draft]);

  const close = () => {
    setDraft(null);
    setProblem('');
  };
  const discard = async (d: PlanDraft) => {
    try {
      await discardPlanDraft(d.id);
      decided.current.add(d.id);
      setWaiting(null);
      close();
    } catch {
      setProblem('That didn’t go through. Try again in a moment.');
    }
  };
  const add = async (d: PlanDraft) => {
    decided.current.add(d.id);
    setWaiting(null);
    close();
    // Not added (the error banner says why): the card comes back, to add it again.
    if ((await onAdd(d)) === false) {
      decided.current.delete(d.id);
      setWaiting(d);
    }
  };
  // Asking for changes opens the assistant; the changed plan shows here as a new card once it's sent.
  const askForChanges = (d: PlanDraft) => {
    openChat(d);
    close();
  };
  // Kept, a program opens in Your programs; not kept (the error banner says why), the card comes back.
  const keep = async (d: PlanDraft, p: ProgramDraft, start: boolean) => {
    decided.current.add(d.id);
    setWaiting(null);
    close();
    if ((await onKeepProgram(p, start, d.id)) === false) {
      decided.current.delete(d.id);
      setWaiting(d);
    }
  };
  // Made, a change saves through the usual save and its notice says what changed; not made, the card comes back.
  const applyChange = async (d: PlanDraft, s: Suggestion, p: Plan) => {
    decided.current.add(d.id);
    setWaiting(null);
    close();
    if ((await onApplyChange(d, s, p)) === false) {
      decided.current.delete(d.id);
      setWaiting(d);
    }
  };
  const waitingProgram = waiting ? programOf(waiting) : null;
  const draftProgram = draft ? programOf(draft) : null;
  const waitingChange = waiting ? changeOf(waiting) : null;
  const draftChange = draft ? changeOf(draft) : null;
  // Worked out from the calendar as it is now, each time it's shown.
  const waitingPlan = waitingChange ? changePlan(waitingChange) : null;
  const draftPlan = draftChange ? changePlan(draftChange) : null;

  return (
    <>
      {waiting && !draft ? (
        <Card pad="sm" style={{ marginTop: 'var(--space-4)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)' }} variant="gem">
          <Sparkle size={16} color={vars.accent} glow={5} />
          <div style={{ flex: '1 1 180px', minWidth: 0 }}>
            <Text variant="subheading" as="div" tone="ink">
              {cardTitle(waiting)}
            </Text>
            <Text variant="body" as="div" tone="slate">
              {waitingPlan
                ? changeLine(waitingPlan, (iso) => dayText(iso, true)) || waiting.title
                : waitingProgram
                  ? programLine(waitingProgram)
                  : `${waiting.title} · ${countLabel(waiting.plan.workouts.length)}`}
            </Text>
          </div>
          <Button tone="primary" size="sm" onClick={() => setDraft(waiting)}>
            Look it over
          </Button>
        </Card>
      ) : null}

      {draft && draftChange ? (
        <ChangeSheet
          open
          title={sheetTitle(draftChange)}
          aside={`from ${senderName(draft.source)}`}
          plan={draftPlan}
          lighter={draftChange.kind === 'lighter'}
          saving={adding}
          problem={problem || null}
          onClose={close}
          onCancel={() => discard(draft)}
          cancelLabel="Don’t keep it"
          onConfirm={() => draftPlan && applyChange(draft, draftChange, draftPlan)}
          extra={
            <>
              {draftChange.text ? (
                <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
                  <Text variant="body" as="span" tone="ink" weight="semibold">
                    {senderName(draft.source)}:{' '}
                  </Text>
                  {draftChange.text}
                </Text>
              ) : null}
              {AVAILABLE.length ? (
                <Button tone="secondary" variant="link" size="sm" onClick={() => askForChanges(draft)} style={{ alignSelf: 'flex-start' }}>
                  Ask {ASSISTANTS[changeWith(draft, AVAILABLE)].name} for changes
                </Button>
              ) : null}
            </>
          }
        />
      ) : draft && draftProgram ? (
        <AssistantProgram
          id={draft.id}
          program={draftProgram}
          createdAt={draft.created_at}
          from={senderName(draft.source)}
          busy={keeping}
          problem={problem}
          onClose={close}
          onKeep={(start) => keep(draft, draftProgram, start)}
          onAsk={AVAILABLE.length ? () => askForChanges(draft) : null}
          onDiscard={() => discard(draft)}
        />
      ) : draft ? (
        <Dialog
          key="review"
          open
          size="md"
          onClose={close}
          title={draft.title}
          aside={`from ${senderName(draft.source)}`}
          description={reviewLine(draft)}
          actions={
            <>
              <Button tone="neutral" variant="ghost" size="sm" onClick={() => discard(draft)}>
                Don’t keep it
              </Button>
              <Button tone="secondary" size="sm" onClick={() => askForChanges(draft)}>
                Ask {ASSISTANTS[changeWith(draft, AVAILABLE)].name} for changes
              </Button>
              <Button tone="primary" size="sm" onClick={() => add(draft)} aria-disabled={adding || undefined}>
                Add {countLabel(draft.plan.workouts.length)}
              </Button>
            </>
          }
        >
          <Weeks workouts={draft.plan.workouts} />
          {problem ? (
            <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 'var(--space-3) 0 0' }}>
              {problem}
            </Text>
          ) : null}
        </Dialog>
      ) : null}
    </>
  );
}

// The plan by week (Sunday to Saturday, as everywhere else in the app), each workout with its day and what it holds.
function Weeks({ workouts }: { workouts: PlanWorkout[] }) {
  const weeks = planWeeks(workouts);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-5)' }}>
      {weeks.map((wk, i) => (
        <section key={wk.start} aria-label={`Week ${i + 1}`} style={{ padding: 'var(--space-3) var(--space-3)', borderRadius: 'var(--radius-md)', background: 'var(--color-canvas)' }}>
          <Text variant="micro" as="h3" tone="muted" style={{ margin: 0 }}>
            {wk.label}
          </Text>
          {wk.list.map((w, j) => (
            <div key={w.date + w.name + j} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-2) 0', borderTop: j ? '1px solid var(--color-line)' : 'none' }}>
              <IconTile size="sm">
                <WorkoutIcon name={planIcon(w)} color="var(--color-accent)" />
              </IconTile>
              <div style={{ minWidth: 0 }}>
                <Text variant="subheading" as="div" tone="ink">
                  {planTag(w) ? (
                    <Text variant="micro" tone="accent" style={{ marginRight: 'var(--space-2)' }}>
                      {planTag(w)}
                    </Text>
                  ) : null}
                  {w.name}
                </Text>
                <Text variant="body" as="div" tone="muted">
                  {shortDate(w.date)} · {planMeta(w)}
                </Text>
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
