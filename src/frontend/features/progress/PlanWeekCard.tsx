import type { ReactNode } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Plus } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Progress, when nothing is planned from today to Saturday: ways to plan the week, in This week's place. `top` (the streak)
 * sits above it in the same card. */
export function PlanWeekCard({ v, top }: { v: PlannerVals; top?: ReactNode }) {
  const n = v.repeatCount ?? 0;
  return (
    <Card as="section" variant="gem" aria-label="This week" style={{ flex: '1 1 260px' }}>
      {top}
      <Text variant="micro" as="div" tone="muted">
        This week
      </Text>
      <Text variant="subheading" as="h3" style={{ margin: 'var(--space-2) 0 0' }}>
        Nothing planned this week yet
      </Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
        {n > 0 ? (
          <Button tone="primary" size="md" onClick={v.repeatWeek} disabled={v.repeatingWeek}>
            {'Repeat last week (' + n + ' ' + (n === 1 ? 'session' : 'sessions') + ')'}
          </Button>
        ) : null}
        <Button tone={n > 0 ? 'secondary' : 'primary'} size="md" onClick={v.pickProgram}>
          Pick a program
        </Button>
        {v.coachOn ? (
          <Button tone="secondary" size="md" onClick={v.buildWithCoach}>
            Build one with the coach
          </Button>
        ) : null}
        <Button variant="dashed" size="md" onClick={v.goNewWorkout}>
          <Plus color="var(--color-accent-deep)" size={17} />
          Add a workout
        </Button>
      </div>
    </Card>
  );
}
