// The numbers: Progress's own page for the numbers behind the check-in (docs/specs/progress.md, How it works): Lifts,
// What you stuck with, Muscles and Effort with Take a lighter week, and Past check-ins. Back returns to Progress.
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { CoachBalance, CoachLifts, PastCheckIns } from '@/frontend/features/coach/CoachSections';
import { StuckWithCard } from './StuckWithCard';

export function NumbersScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack} />
      <PageHeader level="inner" title="The numbers" intro="What’s behind your weekly check-in, counted from your workouts." />
      <CoachLifts v={v} />
      <StuckWithCard v={v} />
      <CoachBalance v={v} />
      <PastCheckIns />
    </div>
  );
}
