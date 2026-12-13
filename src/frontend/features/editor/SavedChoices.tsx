import { Card } from '@moonshot/design-system/card';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { ListRow } from '@moonshot/design-system/list-row';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { KindTag, kindOf } from '@/frontend/components/KindTag';
import { LastNumbersDialog } from '@/frontend/components/LastNumbersDialog';

/** Picking a workout already in the Spellbook instead of making a new one. */
export function SavedChoices({ v }: { v: PlannerVals }) {
  return (
    <>
      <SectionLabel label="Or one from your Spellbook" style={{ margin: 'var(--space-7) 0 var(--space-1)' }} />
      <Text variant="body" tone="muted" as="p" style={{ margin: '0 0 var(--space-3)' }}>
        {v.savedChoicesNote}
      </Text>
      {v.showLogDone ? (
        <Card pad="sm" style={{ margin: '0 0 var(--space-3)' }}>
          <Checkbox switch checked={!!v.logDoneOn} onChange={v.setLogDone}>
            Log it as done
          </Checkbox>
        </Card>
      ) : null}
      {/* The person's own, then the built-in ones by group, as the Spellbook lists them. */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {(v.savedChoiceGroups ?? []).map((g, gi) => (
          <div key={gi}>
            {g?.label ? (
              <SectionLabel list label={g?.label} as="h3" />
            ) : null}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {(g?.items ?? []).map((w, i) => (
                <ListRow key={i} icon={w?.svg} title={w?.name} meta={w?.meta} eyebrow={<KindTag kind={kindOf(w)} />} end="add" onClick={w?.pick} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <LastNumbersDialog ask={v.dayLastAsk} />
    </>
  );
}
