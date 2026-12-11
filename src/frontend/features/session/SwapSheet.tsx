import { SearchBar } from '@moonshot/design-system/text-field';
import { Button } from '@moonshot/design-system/buttons';
import { Dialog } from '@moonshot/design-system/dialog';
import { RadioGroup } from '@moonshot/design-system/radio';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/**
 * Swapping an exercise of today's workout for another, as a sheet: up to five suggestions for the same areas (other
 * equipment first, with what was lifted on each last time), a search of the whole Spellbook, what the new one takes
 * on, and "Swap it".
 */
export function SwapSheet({ v }: { v: PlannerVals }) {
  return (
    <Dialog
      open={!!v.swapOpen}
      onClose={v.cancelSwap}
      title={v.swapTitle}
      variant="sheet"
      description={v.swapNote}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={v.cancelSwap}>
            Cancel
          </Button>
          <Button tone="primary" size="lg" onClick={v.doSwap} disabled={!v.canSwapNow}>
            Swap it
          </Button>
        </>
      }
    >
      <div style={{ marginTop: 'var(--space-4)' }}>
        <SearchBar
          inset
          value={v.swapQuery}
          onChange={v.setSwapQuery}
          onClear={v.clearSwapQuery}
          placeholder="Search the Spellbook"
          status={v.swapStatus}
        />
      </div>
      <div style={{ marginTop: 'var(--space-4)' }}>
        {v.swapChoices.length ? (
          <RadioGroup label={v.swapListLabel} options={v.swapChoices} value={v.swapPick} onChange={v.setSwapPick} />
        ) : (
          <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
            {v.swapEmpty}
          </Text>
        )}
      </div>
      {v.swapTakes ? (
        <Text variant="body" tone="slate" as="p" style={{ margin: 'var(--space-4) 0 0' }}>
          {v.swapTakes}
        </Text>
      ) : null}
    </Dialog>
  );
}
