import type { ReactNode } from 'react';
import { Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Text } from '@moonshot/design-system/typography';
import { ChevronRight } from '@moonshot/design-system/icons';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

// The bar's parts: done solid, partly done striped, missed grey. What's still to go is the track.
const SEGMENT = {
  done: 'var(--color-accent)',
  partly:
    'repeating-linear-gradient(135deg,color-mix(in srgb, var(--color-accent) var(--alpha-5), transparent) 0 3px,color-mix(in srgb, var(--color-accent) var(--alpha-3), transparent) 3px 6px)',
  missed: 'color-mix(in srgb, var(--color-ink) var(--alpha-2), transparent)',
};

/** Progress: this week's sessions, done, partly done, missed and to go; pressing it opens the week. `top` (the streak)
 * sits above it in the same card. */
export function ThisWeekCard({ v, top }: { v: PlannerVals; top?: ReactNode }) {
  return (
    <Card pad="sm" variant="gem" style={{ flex: '1 1 260px' }}>
      {top}
      <Pressable
        onClick={v.openWeek}
        style={{ display: 'block', position: 'relative', width: '100%', minHeight: '44px', paddingRight: '40px', textAlign: 'left', borderRadius: 'var(--radius-sm)' }}
      >
      <span aria-hidden="true" style={{ position: 'absolute', top: 0, right: 0, display: 'flex' }}>
        <ChevronRight color="var(--color-muted)" size={17} />
      </span>
      <Text variant="micro" as="span" tone="muted" style={{ display: 'block' }}>
        {v.wkHas ? v.wkEyebrow : 'This week'}
      </Text>
      {v.wkEmpty ? (
        <Text variant="strong" as="span" tone="muted" style={{ display: 'block', margin: 'var(--space-2) 0 0' }}>
          Nothing planned this week yet.
        </Text>
      ) : null}
      {v.wkHas ? (
        <>
          <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 'var(--space-1) var(--space-3)', marginTop: 'var(--space-2)' }}>
            {(v.wkParts ?? []).map((p) => (
              <span key={p.label} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 'var(--space-1)' }}>
                <Text variant="heading">{p.n}</Text>
                <Text variant="strong" tone="muted">
                  {p.label}
                </Text>
              </span>
            ))}
          </span>
          <span
            aria-hidden="true"
            style={{
              display: 'flex',
              height: '7px',
              borderRadius: 'var(--radius-full)',
              background: 'var(--color-accent-tint)',
              marginTop: 'var(--space-4)',
              overflow: 'hidden',
            }}
          >
            {(v.wkSegments ?? []).map((g) => (
              <span key={g.kind} style={{ display: 'block', width: g.pct + '%', background: SEGMENT[g.kind] }} />
            ))}
          </span>
        </>
      ) : null}
      </Pressable>
    </Card>
  );
}
