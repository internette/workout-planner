'use client';
import { useState } from 'react';
import { SearchBar } from '@moonshot/design-system/text-field';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { Camera } from '@moonshot/design-system/icons';
import { PhotoPicker } from '@moonshot/design-system/photo-picker';
import { RadioGroup } from '@moonshot/design-system/radio';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { usePhotoScan } from '@/frontend/shared/usePhotoScan';
import { vendorOn } from '@/shared/vendors';

/**
 * Swapping an exercise of today's workout for another, as a sheet: up to five suggestions for the same areas (other
 * equipment first, with what was lifted on each last time), a search of the whole Spellbook, what the new one takes
 * on, and "Swap it". "Scan another machine" takes a photo of a free one, and the coach's exercises for it take the
 * suggestions' place.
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
      {/* Mounted with the sheet, so a new sheet starts without the last photo. */}
      {vendorOn('coach') && v.swapOpen ? <ScanMachine v={v} /> : null}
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

/** "Scan another machine": a link that opens the photo picker, then the photo with what the coach found in it. */
function ScanMachine({ v }: { v: PlannerVals }) {
  const [open, setOpen] = useState(false);
  const scanner = usePhotoScan((scan) => v.setSwapScan(scan), 'search the Spellbook');
  const { photo, busy, problem, online } = scanner;
  const back = () => {
    scanner.reset();
    v.setSwapScan(null);
    setOpen(false);
  };

  if (!open)
    return (
      <Button tone="secondary" variant="link" size="sm" onClick={() => setOpen(true)} style={{ marginTop: 'var(--space-2)' }}>
        <Camera size={16} color="currentColor" />
        Scan another machine
      </Button>
    );
  return (
    <div style={{ marginTop: 'var(--space-4)' }}>
      <PhotoPicker
        title="Take a photo of a free machine"
        description="The coach suggests exercises for it that work the same muscles."
        photo={photo}
        photoAlt="Your photo of the machine"
        onPick={(f) => scanner.read(f, v.swapArea)}
        onRemove={back}
        disabled={busy || !online}
        note={online ? null : 'Needs a connection. You can still search the Spellbook.'}
      >
        {busy ? (
          <Text variant="body" tone="slate" as="p" style={{ margin: 0 }} role="status">
            Looking at your photo…
          </Text>
        ) : v.swapScanned ? (
          <Text variant="subheading" as="p" style={{ margin: 0 }}>
            {v.swapScanned}
          </Text>
        ) : null}
      </PhotoPicker>
      {!photo ? (
        <Button tone="neutral" variant="ghost" size="sm" onClick={back} style={{ marginTop: 'var(--space-2)' }}>
          Back to suggestions
        </Button>
      ) : null}
      {problem ? (
        <Callout tone="warning" role="status" style={{ marginTop: 'var(--space-3)' }}>
          {problem}
        </Callout>
      ) : null}
    </div>
  );
}
