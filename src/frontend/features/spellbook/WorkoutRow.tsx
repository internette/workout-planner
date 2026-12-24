import { IconTile } from '@moonshot/design-system/icon-tile';
import { ListRow } from '@moonshot/design-system/list-row';
import { withAreas } from '@/frontend/components/workoutRow';

/** A saved workout in the Spellbook’s list, drawn as every workout row is (spellbook rule 1a): its kind, name, and one
 * line with its length and target areas. Its exercises are on its page. */
export function WorkoutRow({ workout }: { workout: any }) {
  return (
    <ListRow
      align="top"
      leading={<IconTile as="span" size="xs" variant="flat">{workout?.svg}</IconTile>}
      eyebrow={workout?.typeLabel}
      title={workout?.name}
      meta={withAreas(workout?.meta, workout?.areas)}
      onClick={workout?.open}
    />
  );
}
