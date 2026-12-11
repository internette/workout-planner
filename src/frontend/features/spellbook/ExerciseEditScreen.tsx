// Editing an exercise saved in the Spellbook.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import { ExerciseEditForm } from '@/frontend/features/spellbook/ExerciseEditForm';

export function ExerciseEditScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.exerciseEdit.cancel} />
      {/* The same as the workout editor: Back on its own row, then what's being edited. */}
      <PageHeader level="inner" title={v.exerciseEdit.heading} />
      <ExerciseEditForm v={v} />
    </div>
  );
}
