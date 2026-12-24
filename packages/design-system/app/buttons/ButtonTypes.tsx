'use client';

import { useState } from 'react';
import { Button } from '../../src/buttons';
import { SegmentedControl } from '../../src/segmented-control';

// Each tone.
const TYPES = ['primary', 'secondary', 'neutral', 'danger'] as const;
type Type = (typeof TYPES)[number];

const sizes = ['xs', 'sm', 'md', 'lg'] as const;
const label: React.CSSProperties = { width: 130, fontSize: 'var(--text-sm)', color: 'var(--color-muted)' };

/** The Tones example: pick a tone, and see it solid and ghost at every size. */
export function ButtonTypes({ rowStyle }: { rowStyle: React.CSSProperties }) {
  const [type, setType] = useState<Type>('primary');
  const versions = [false, true];
  return (
    <>
      <SegmentedControl<Type> label="Tone" semantics="options" wrap options={TYPES.map((t) => ({ value: t, label: t }))} value={type} onChange={setType} style={{ marginBottom: 12 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {versions.map((ghost) => (
          <div key={String(ghost)} style={rowStyle}>
            <code style={label}>{ghost ? `${type} ghost` : type}</code>
            {sizes.map((size) => (
              <Button key={size} size={size} tone={type} variant={ghost ? 'ghost' : 'solid'}>
                {size === 'xs' ? 'Back' : 'Save workout'}
              </Button>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
