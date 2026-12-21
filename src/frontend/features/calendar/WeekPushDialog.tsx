import { Button } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Dialog } from '@moonshot/design-system/dialog';
import { ListRow } from '@moonshot/design-system/list-row';
import { Stepper } from '@moonshot/design-system/stepper';
import { Label } from '@moonshot/design-system/text-field';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Push this week back (docs/specs/calendar.md, rules 16a–16e): how long, what moves where, and what else changes. */
export function WeekPushDialog({ v }: { v: PlannerVals }) {
  const m = v.weekPushSheet;
  if (!m) return null;
  return (
    <Dialog
      open={m.open}
      onClose={m.cancel}
      title="Push this week back"
      variant="sheet"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={m.cancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={m.save} aria-disabled={!m.canSave || m.busy || undefined}>
            {m.busy ? 'Pushing back…' : m.saveLabel}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        <div>
          <Label tone="slate" aria-hidden="true">
            How long
          </Label>
          <Stepper
            value={m.weeks}
            onChange={m.setWeeksText}
            onLess={m.fewerWeeks}
            onMore={m.moreWeeks}
            label="How many weeks to push this week back"
            lessLabel="One week less"
            moreLabel="One week more"
            unit={m.weeksUnit}
            inputMode="numeric"
          />
        </div>
        {m.moves.length ? (
          <div>
            <Label tone="slate" aria-hidden="true">
              What moves
            </Label>
            <Card pad="sm">
              {m.moves.map((x) => (
                <ListRow key={x.key} variant="plain" end="none" title={x.name} meta={x.from + ' → ' + x.to} aria-label={x.name + ', from ' + x.from + ' to ' + x.to} />
              ))}
            </Card>
          </div>
        ) : null}
        <Card pad="sm" variant="inset">
          <Text variant="body" weight="semibold" as="p" style={{ margin: 0 }}>
            {m.summary}
          </Text>
          {m.programs.map((p) => (
            <Text key={p} variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {p}
            </Text>
          ))}
          {m.skips ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {m.skips}
            </Text>
          ) : null}
        </Card>
      </div>
    </Dialog>
  );
}
