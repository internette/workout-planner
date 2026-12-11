import { Pressable } from '@moonshot/design-system/buttons';
import { ChevronRight } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** A workout under way, seen from anywhere else in the app: its name and whether it's going, tapped to go back to it. */
export function LiveBar({ v }: { v: PlannerVals }) {
  const b = v.liveBar;
  if (!b) return null;
  const going = b.state === 'In progress';
  return (
    <Pressable
      onClick={b.open}
      aria-label={'Back to your workout, ' + b.name + ', ' + b.state.toLowerCase()}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        width: '100%',
        minHeight: '44px',
        marginBottom: 'var(--space-4)',
        padding: 'var(--space-2) var(--space-3)',
        borderRadius: 'var(--radius-md)',
        background: 'var(--color-accent-tint)',
        border: '1px solid var(--color-accent)',
        textAlign: 'left',
      }}
    >
      <span
        aria-hidden="true"
        style={{ flex: 'none', width: '8px', height: '8px', borderRadius: 'var(--radius-full)', background: going ? 'var(--color-accent)' : 'var(--color-muted)' }}
      />
      <Text variant="body" weight="semibold" tone="ink" style={{ flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {b.name}
      </Text>
      <Text variant="body" weight="semibold" style={{ flex: 'none', color: 'var(--color-accent-deep)' }}>
        {b.state}
      </Text>
      <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={16} />
    </Pressable>
  );
}
