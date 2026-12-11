import { Chip, ChipGroup } from '@moonshot/design-system/chip';
import { Label } from '@moonshot/design-system/text-field';
import { Text } from '@moonshot/design-system/typography';

export interface MuscleChoice {
  /** For each area picked that has more than one muscle, its muscles: picked, or (none picked yet) guessed. */
  groups: { area: string; chips: { name: string; on: boolean; guess: boolean; toggle: () => void }[] }[];
  /** What was guessed from the name, said under the chips: "Looks like Biceps. Tap to keep, or pick others." */
  hint: string;
}

export interface AreaChoiceProps {
  /** Every target area, with whether it's picked and how to change that. */
  areas: { name: string; on: boolean; toggle: () => void }[];
  /** The muscles under the areas picked, once the database can keep them (null before). */
  muscles?: MuscleChoice | null;
}

// A muscle guessed from the name, before any is picked: outlined in the theme color, not filled.
const guessed = { boxShadow: 'inset 0 0 0 1.5px var(--color-accent-deep)', color: 'var(--color-accent-deep)' } as const;

/** Picking an exercise's target areas: the label, then one chip per area to turn on or off. Under each area that's
 * on, its muscles (Arms: Biceps, Triceps, Forearms), so a swap can keep to the same ones. */
export function AreaChoice({ areas, muscles }: AreaChoiceProps) {
  return (
    <>
      <Label style={{ margin: 'var(--space-4) 0 var(--space-2)' }}>Target areas</Label>
      <ChipGroup>
        {areas.map((a) => (
          <Chip key={a.name} tone="choice" size="md" selected={a.on} onClick={a.toggle}>
            {a.name}
          </Chip>
        ))}
      </ChipGroup>
      {muscles && muscles.groups.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
          {muscles.groups.map((g) => (
            <div
              key={g.area}
              role="group"
              aria-label={g.area + ' muscles'}
              style={{ paddingLeft: 'var(--space-3)', borderLeft: '2px solid var(--color-line)' }}
            >
              <Text variant="body" tone="muted" as="div" style={{ marginBottom: 'var(--space-2)' }}>
                {g.area}: which muscles?
              </Text>
              <ChipGroup>
                {g.chips.map((c) => (
                  <Chip
                    key={c.name}
                    tone="choice"
                    size="md"
                    selected={c.on}
                    onClick={c.toggle}
                    style={c.guess ? guessed : undefined}
                    aria-label={c.guess ? c.name + ', guessed from the name' : undefined}
                  >
                    {c.name}
                  </Chip>
                ))}
              </ChipGroup>
            </div>
          ))}
          {muscles.hint ? (
            <Text variant="body" weight="medium" as="p" style={{ margin: 0, color: 'var(--color-accent-deep)' }}>
              {muscles.hint}
            </Text>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
