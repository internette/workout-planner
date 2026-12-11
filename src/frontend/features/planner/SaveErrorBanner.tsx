import { Text } from '@moonshot/design-system/typography';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Says a save didn’t go through, until it’s dismissed. */
export function SaveErrorBanner({ v }: { v: PlannerVals }) {
  return (
    <Callout
      tone="danger"
      role="alert"
      action={
        <Button tone="danger" variant="ghost" size="xs" onClick={v.dismissError}>
          Dismiss
        </Button>
      }
      style={{ marginBottom: 'var(--space-4)' }}
    >
      Couldn&apos;t save that. Check your connection and try again.
      <Text variant="small" as="span" style={{ display: 'block', marginTop: 'var(--space-1)', opacity: 'var(--alpha-7)' }}>
        {v.saveError}
      </Text>
    </Callout>
  );
}
