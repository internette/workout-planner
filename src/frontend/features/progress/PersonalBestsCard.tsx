import type { CSSProperties, ReactNode } from 'react';
import { Card } from '@moonshot/design-system/card';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { Pressable } from '@moonshot/design-system/buttons';
import { ChevronRight } from '@moonshot/design-system/icons';

/** A best: a lift opens its exercise page (with its History); a ride or run is plain. */
function Row({ open, label, style, children }: { open?: (() => void) | null; label: string; style: CSSProperties; children: ReactNode }) {
  return open ? (
    <Pressable onClick={open} aria-label={'Open ' + label} style={{ ...style, minHeight: '44px' }}>
      {children}
    </Pressable>
  ) : (
    <div style={style}>{children}</div>
  );
}

/** Progress: personal bests, all time. */
export function PersonalBestsCard({ v, style }: { v: PlannerVals; style?: CSSProperties }) {
  return (
    <Card style={style}>
      <SectionLabel label="Personal bests" aside={v.allTimeLabel} />
      {v.recordsEmpty ? (
        <Text variant="strong" as="p" tone="muted" style={{ margin: 'var(--space-3) 0 0' }}>
          Tick off an exercise with a weight, or finish a ride, and your bests show up here.
        </Text>
      ) : null}
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', marginTop: 'var(--space-3)' }}
      >
        {(v.records ?? []).map((r, i) => (
          <Row key={i} open={r?.open} label={r?.name + ', ' + r?.value} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-3) 0', width: '100%', textAlign: 'left', borderBottom: r?.last ? undefined : '1px solid var(--color-line)' }}>
            <Text variant="strong" tone="ink" style={{ flex: '1', minWidth: '0' }}>
              {r?.name}
            </Text>
            <Text variant="figure" tone="ink" style={{ flex: 'none' }}>
              {r?.value}
            </Text>
            {r?.delta ? (
              <span style={{ flex: 'none', width: '44px', textAlign: 'right', fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-accent-deep)' }}>{r?.delta}</span>
            ) : null}
            {r?.open ? <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={16} /> : null}
          </Row>
        ))}
      </div>
    </Card>
  );
}
