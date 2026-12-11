// One Chronicle entry: writing it, or reading it back.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { Button } from '@moonshot/design-system/buttons';
import { BackBar } from '@moonshot/design-system/page-header';
import { Pencil } from '@moonshot/design-system/icons';
import { DiaryEntryForm } from '@/frontend/features/chronicle/DiaryEntryForm';
import { EntryReadView } from '@/frontend/features/chronicle/EntryReadView';

export function EntryScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.diaryBackLabel || v.backLabel} onBack={v.diaryBack}>
        {v.diaryReading ? (
          <Button tone="secondary" size="sm" onClick={v.editEntry} style={{ whiteSpace: 'nowrap' }}>
            <Pencil color="var(--color-accent-deep)" size={16} />
            Edit
          </Button>
        ) : null}
      </BackBar>
      {v.diaryReading ? <EntryReadView v={v} /> : null}
      {v.diaryEditing ? <DiaryEntryForm v={v} /> : null}
    </div>
  );
}
