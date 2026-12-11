import { Badge } from '@moonshot/design-system/badge';
import { DisclosureRow } from '@moonshot/design-system/disclosure';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Chip, ChipGroup, ChoiceChips } from '@moonshot/design-system/chip';
import { Dialog } from '@moonshot/design-system/dialog';
import { Close, Sliders } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** The Spellbook's Filter button, beside the search: how many filters are on, and a sheet to change them. */
export function FilterButton({ v }: { v: PlannerVals }) {
  const n = v.activeFilters?.length ?? 0;
  return (
    <>
      <Pressable
        onClick={v.openFilter}
        aria-haspopup="dialog"
        aria-label={n ? 'Filter, ' + n + ' on' : 'Filter'}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          flex: 'none',
          padding: '0 var(--space-4)',
          background: 'var(--color-surface)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--elevation-hairline)',
          fontSize: 'var(--text-base)',
          fontWeight: 'var(--font-weight-bold)',
          color: 'var(--color-ink)',
        }}
      >
        <Sliders color="var(--color-muted)" size={18} />
        {/* The word goes on the narrowest phones, to leave the search room; the button's name still says it. */}
        <span className="filter-word">Filter</span>
        {n ? (
          <Badge tone="accent" size="sm" aria-hidden="true">
            {n}
          </Badge>
        ) : null}
      </Pressable>
      <FilterSheet v={v} />
    </>
  );
}

/** What's filtered, under the search: a chip for each, ✕ to take it off, and Clear for all of them. Nothing when
 * nothing is. */
export function ActiveFilters({ v }: { v: PlannerVals }) {
  const list = v.activeFilters ?? [];
  if (!list.length) return null;
  return (
    <ChipGroup label="Filters on" style={{ marginTop: 'var(--space-3)' }}>
      {list.map((f) => (
        <Chip
          key={f.label}
          size="md"
          onClick={f.remove}
          aria-label={'Remove filter: ' + f.label}
          trailing={<Close color="var(--color-muted)" strokeWidth={2.2} size={13} />}
        >
          {f.label}
        </Chip>
      ))}
      {list.length > 1 ? (
        <Button tone="neutral" variant="ghost" size="sm" onClick={v.clearFilters}>
          Clear
        </Button>
      ) : null}
    </ChipGroup>
  );
}

const section = { marginTop: 'var(--space-5)' };
const heading = { marginBottom: 'var(--space-3)' };

/** The filters themselves: the kind (workouts only), target areas, and the equipment you have. A sheet on a phone. */
function FilterSheet({ v }: { v: PlannerVals }) {
  return (
    <Dialog
      open={!!v.filterOpen}
      onClose={v.closeFilter}
      title={v.filterTitle ?? 'Filter'}
      variant="sheet"
      actions={
        <>
          {v.activeFilters?.length ? (
            <Button tone="neutral" variant="ghost" size="md" onClick={v.clearFilters}>
              Clear all
            </Button>
          ) : null}
          <Button tone="primary" size="md" onClick={v.closeFilter}>
            {v.filterShowLabel}
          </Button>
        </>
      }
    >
      {v.showKindInFilter ? (
        <div style={section}>
          <Text variant="micro" as="div" tone="slate" aria-hidden="true" style={heading}>
            Kind
          </Text>
          <ChoiceChips label="Kind" options={v.workoutKindOptions ?? []} value={v.workoutKind} onChange={v.setWorkoutKind} />
        </div>
      ) : null}
      <div style={section}>
        <Text variant="micro" as="div" tone="slate" aria-hidden="true" style={heading}>
          Target areas
        </Text>
        <ChipGroup label="Target areas">
          {(v.areaFilterOptions ?? []).map((o) => (
            <Chip key={o.name} tone="choice" size="md" selected={o.on} onClick={() => o.set(!o.on)}>
              {o.name}
            </Chip>
          ))}
        </ChipGroup>
      </div>
      {v.equipFilterShown ? (
        <div style={section}>
          <Text variant="micro" as="div" tone="slate" aria-hidden="true" style={{ marginBottom: 'var(--space-1)' }}>
            Equipment you have
          </Text>
          <Text variant="body" tone="muted" as="p" style={{ margin: '0 0 var(--space-1)' }}>
            Shows what you can do with what you tick. Bodyweight exercises always show. Kept on this device.
          </Text>
          <EquipmentGroups v={v} />
        </div>
      ) : null}
    </Dialog>
  );
}

/** The equipment to tick, by group. Each group opens on its own; its ticks show on its row while it's closed. */
function EquipmentGroups({ v }: { v: PlannerVals }) {
  return (
    <>
      {(v.equipFilterGroups ?? []).map((g, gi) => (
        <div key={g.label}>
          <DisclosureRow variant="divided" open={!!g.open} onToggle={g.toggle} controls={'equip-filter-' + gi}>
            <Text variant="strong" as="span" tone="ink" style={{ flex: 'none' }}>
              {g.label}
            </Text>
            <Text
              variant="body"
              as="span"
              tone="accent"
              weight="semibold"
              style={{ flex: '1', minWidth: '0', textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {g.picked}
            </Text>
          </DisclosureRow>
          {g.open ? (
            <div
              id={'equip-filter-' + gi}
              role="group"
              aria-label={g.label}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(130px,1fr))', gap: 'var(--space-2) var(--space-3)', padding: 'var(--space-3) 0 var(--space-2)' }}
            >
              {g.items.map((o) => (
                <Checkbox key={o.name} checked={o.on} onChange={o.set}>
                  {o.name}
                </Checkbox>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
}
