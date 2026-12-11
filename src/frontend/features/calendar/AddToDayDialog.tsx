import { Button } from '@moonshot/design-system/buttons';
import { Dialog } from '@moonshot/design-system/dialog';
import { Plus } from '@moonshot/design-system/icons';
import { ListRow } from '@moonshot/design-system/list-row';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Adding a workout to a day: one already saved, or a new one. */
export function AddToDayDialog({ v }: { v: PlannerVals }) {
  return (
    <Dialog
      open={!!v.addToDialog?.open}
      onClose={v.addToDialog?.cancel}
      title={v.addToDialog?.title ?? ''}
      actions={
        <Button tone="neutral" variant="ghost" size="md" onClick={v.addToDialog?.cancel}>
          Cancel
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
        {(v.addToDialog?.options ?? []).map((o, i) => (
          <ListRow key={i} title={o?.name} meta={o?.meta} disabled={o?.disabled} onClick={o?.pick} />
        ))}
        <Button variant="dashed" size="md" fullWidth onClick={v.addToDialog?.pickNew}>
          <Plus color="var(--color-accent-deep)" size={16} />
          New workout
        </Button>
      </div>
    </Dialog>
  );
}
