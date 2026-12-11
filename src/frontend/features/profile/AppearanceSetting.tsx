'use client';

import { useEffect, useState } from 'react';
import { ACCENTS, paletteFor } from '@moonshot/design-system/colors';
import { IconChoiceGroup } from '@moonshot/design-system/icon-choice-group';
import { SegmentedControl } from '@moonshot/design-system/segmented-control';
import { Text } from '@moonshot/design-system/typography';
import { savedAccent, savedTheme, setAccent, setTheme, type Accent, type Theme } from '@moonshot/design-system/theme';
import { accentOpen, lockedThemes } from '@/frontend/features/boss/loot';

const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-4)' };

/** Settings → Appearance: the color and light or dark. Saved in this browser and applied at once (its card says so).
 * Gold and peach are boss loot: their swatches join the others once their boss is beaten, and until then a line under
 * the swatches says which boss to beat. */
export function AppearanceSetting({ won }: { won: readonly number[] }) {
  const open = ACCENTS.filter((a) => accentOpen(a.name, won));
  const locked = lockedThemes(won);
  const [theme, setThemeState] = useState<Theme>('light');
  const [accent, setAccentState] = useState<Accent>('pink');
  // Read after mounting: the server doesn't know what this browser saved.
  useEffect(() => {
    setThemeState(savedTheme());
    setAccentState(savedAccent());
  }, []);
  const pickTheme = (t: Theme) => {
    setTheme(t);
    setThemeState(t);
  };
  const pickAccent = (a: Accent) => {
    setAccent(a);
    setAccentState(a);
  };
  return (
    <>
      <div style={row}>
        <div style={{ flex: '1 1 120px', minWidth: 0 }}>
          <Text variant="strong" as="div" tone="ink" id="color-label">
            Color
          </Text>
          {/* The chosen one's name: the swatches alone only say it on hover. */}
          <Text variant="body" as="div" tone="muted" style={{ marginTop: 'var(--space-1)' }}>
            {(ACCENTS.find((a) => a.name === accent) || ACCENTS[0]).label}
          </Text>
        </div>
        <IconChoiceGroup
          labelledBy="color-label"
          variant="swatch"
          shape="round"
          style={{ flexWrap: 'nowrap', gap: 'var(--space-1)' }}
          options={open.map((a) => ({
            value: a.name,
            label: a.label,
            color: a.swatch,
            // The tick is the theme's own color for things on its accent.
            checkColor: paletteFor('light', a.name).surface,
          }))}
          value={accent}
          onChange={pickAccent}
        />
      </div>
      {locked.length ? (
        <Text variant="body" as="p" tone="muted" style={{ margin: 'var(--space-2) 0 0' }}>
          {'Boss loot: ' + locked.map((l) => (ACCENTS.find((a) => a.name === l.accent)?.label ?? l.accent) + ' unlocks when you beat ' + l.boss.replace(/^The /, 'the ')).join('. ') + '.'}
        </Text>
      ) : null}
      <div style={row}>
        <div style={{ flex: '1 1 120px', minWidth: 0 }}>
          <Text variant="strong" as="div" tone="ink">
            Theme
          </Text>
        </div>
        <SegmentedControl
          label="Theme"
          size="sm"
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={theme}
          onChange={pickTheme}
        />
      </div>
    </>
  );
}
