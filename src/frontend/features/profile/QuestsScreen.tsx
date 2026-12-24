// Quests, from the Profile's Quests row (docs/specs/profile-and-settings.md, rule 3): this week's quests, each opening
// its day, and the quests cleared all time. Back returns to Profile.
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { WeekQuestsCard } from '@/frontend/features/progress/WeekQuestsCard';
import { QuestsClearedCard } from './QuestsClearedCard';

export function QuestsScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack} />
      <PageHeader level="inner" title="Quests" />
      <WeekQuestsCard v={v} />
      <QuestsClearedCard v={v} />
    </div>
  );
}
