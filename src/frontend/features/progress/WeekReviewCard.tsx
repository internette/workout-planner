import type { ReactNode } from 'react';
import { Card } from '@moonshot/design-system/card';
import { Stat } from '@moonshot/design-system/stat';
import { Text } from '@moonshot/design-system/typography';
import { QuickCheckIn } from '@/frontend/features/progress/ReadinessCard';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Progress on Saturday and Sunday: the week in review, with a tile for each kind of win the week had, then the
 * weekend's quick checks for readiness. `top` (the streak) sits above it in the same card. */
export function WeekReviewCard({ v, top }: { v: PlannerVals; top?: ReactNode }) {
  const r = v.weekReview;
  if (!r) return null;
  return (
    <Card as="section" variant="tint" aria-label={r.eyebrow}>
      {top}
      <Text variant="micro" as="div" tone="accent">
        {r.eyebrow}
      </Text>
      <Text variant="heading" as="h3" style={{ margin: 'var(--space-2) 0 0' }}>
        {r.title}
      </Text>
      {r.note ? (
        <Text variant="body" as="p" tone="slate" style={{ margin: 'var(--space-2) 0 0' }}>
          {r.note}
        </Text>
      ) : null}
      {r.wins.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
          {r.wins.map((w) => (
            <Card key={w.label} pad="sm">
              <Stat label={w.label} value={w.value} note={w.note} />
            </Card>
          ))}
        </div>
      ) : null}
      {/* Readiness quick checks: one at a time, once a weekend each, with Skip. */}
      <QuickCheckIn v={v} />
    </Card>
  );
}
