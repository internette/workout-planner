// Bosses, from the Profile's Bosses row (docs/specs/profile-and-settings.md, rule 4): the trophies, and the next boss
// or the one being fought. Back returns to Profile.
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { BossesCard } from './BossesCard';

export function BossesScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack} />
      <PageHeader level="inner" title="Bosses" count={v.bossesLabel} />
      <BossesCard v={v} />
    </div>
  );
}
