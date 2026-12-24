import { Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { BossGlyph } from './BossGlyph';
import { useWornCrest, wearCrest } from './loot';

/** The Bosses page: the bosses beaten, the one being fought, and the next few still ahead. A beaten boss can be tapped to wear
 * its crest on the profile picture (boss loot), and tapped again to take it off. */
export function BossesCard({ v }: { v: PlannerVals }) {
  const worn = useWornCrest(v.bossWonKs);
  const wornName = worn == null ? null : (v.bossCrests ?? []).find((c) => c.k === worn)?.name;
  return (
    <Card style={{ marginTop: 'var(--space-4)' }}>
      {/* The page's title says how many are beaten, so the card has no heading of its own. */}
      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))',
          gap: 'var(--space-3)',
        }}
      >
        {(v.bossTrophies ?? []).map((b) => (
          <li key={b.k}>
            {b.won ? (
              <Pressable
                aria-pressed={worn === b.k}
                aria-label={'Wear the ' + b.label + ' crest'}
                onClick={() => wearCrest(worn === b.k ? null : b.k)}
                style={{ ...trophy, borderRadius: 'var(--radius-md)', padding: 'var(--space-1) 0' }}
              >
                {tile(b, worn === b.k)}
                <Text variant="small" tone="ink" style={label}>
                  {b.label}
                </Text>
              </Pressable>
            ) : (
              <div style={trophy}>
                {tile(b, false)}
                <Text variant="small" tone="muted" style={label}>
                  {b.label}
                </Text>
              </div>
            )}
          </li>
        ))}
      </ul>
      {v.bossCrests?.length ? (
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-3) 0 0' }}>
          {wornName
            ? 'Wearing the ' + wornName.replace(/^The /, '') + ' crest on your profile picture. Tap it again to take it off.'
            : 'Tap a boss you’ve beaten to wear its crest on your profile picture.'}
        </Text>
      ) : null}
      {v.bossNext ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-1) var(--space-3)', marginTop: 'var(--space-4)' }}>
          <div>
            <Text variant="small" tone="muted" as="div">
              {v.bossNext.label}
            </Text>
            <Text variant="strong" tone="ink" as="div">
              {v.bossNext.value}
            </Text>
          </div>
          <Text variant="body" tone="slate">
            {v.bossNext.aside}
          </Text>
        </div>
      ) : null}
    </Card>
  );
}

type Trophy = NonNullable<PlannerVals['bossTrophies']>[number];

const trophy: React.CSSProperties = { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-1)' };
const label: React.CSSProperties = { textAlign: 'center', lineHeight: 'var(--leading-tight)' };

// A beaten boss is drawn in its rank's deep shade on its tint; the one being fought gets the pink ring, and the crest
// being worn the same ring with a surface gap, as a chosen swatch has.
const tile = (b: Trophy, wearing: boolean) => (
  <span
    style={{
      width: '60px',
      height: '60px',
      borderRadius: 'var(--radius-md)',
      background: b.won ? b.tint : 'var(--color-mist)',
      boxShadow: wearing
        ? '0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-accent)'
        : b.fighting
          ? 'inset 0 0 0 2px var(--color-accent)'
          : undefined,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <BossGlyph k={b.k} fill={b.won || b.fighting ? b.deep : 'var(--color-outline)'} size={36} faded={!b.won && !b.fighting} solid />
  </span>
);
