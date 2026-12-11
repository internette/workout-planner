import type { CSSProperties } from 'react';

/** Where something stands: a day, a session. */
export type DayStatus = 'done' | 'partly' | 'missed' | 'planned' | 'rest';

export interface StatusDotProps {
  status: DayStatus;
  /** `sm` under a date (the week strip, the month grid, the legend); `md` at the end of a week row. */
  size?: 'sm' | 'md';
  /** Drawn on the accent color: a selected day. */
  selected?: boolean;
}

// Done is a filled dot, planned a ring, missed a hollow diamond (a shape of its own, not only a greyer ring), partly done
// a half-filled dot, and a rest day a short dash. The words are always beside it or in the control's name; this only shows it.
const SIZES = {
  sm: { dot: 6, partly: 8, missed: 7, rest: [8, 2] },
  md: { dot: 8, partly: 8, missed: 9, rest: [14, 2] },
};

/** Where a day or a session stands, as a small mark: done is a filled dot, planned a ring, missed a hollow diamond,
 * partly done a half-filled dot, and a rest day a short dash. Hidden from screen readers: say the status in words
 * beside it or in the control's name. */
export function StatusDot({ status, size = 'sm', selected = false }: StatusDotProps) {
  const s = SIZES[size];
  const ink = selected ? 'var(--color-surface)' : 'var(--color-slate)';
  const round = (px: number, rest: CSSProperties): CSSProperties => ({ width: px, height: px, borderRadius: 'var(--radius-full)', ...rest });
  const style: CSSProperties =
    status === 'done'
      ? round(s.dot, { background: ink })
      : status === 'partly'
        ? round(s.partly, { boxShadow: `inset 0 0 0 1.5px ${ink}`, background: `linear-gradient(90deg,${ink} 50%,transparent 50%)` })
        : status === 'missed'
          ? { width: s.missed, height: s.missed, boxShadow: `inset 0 0 0 1.5px ${selected ? ink : 'var(--color-muted)'}`, transform: 'rotate(45deg) scale(0.86)' }
          : status === 'planned'
            ? round(s.dot, { boxShadow: `inset 0 0 0 1.5px ${selected ? ink : 'var(--color-teal-deep)'}` })
            : {
                width: s.rest[0],
                height: s.rest[1],
                borderRadius: 'var(--radius-full)',
                background: selected ? ink : 'var(--color-outline)',
              };
  return <span aria-hidden="true" style={{ flex: 'none', display: 'block', ...style }} />;
}

/** One dot per step, filled once done: the sets of an exercise. Hidden from screen readers: the words beside it say
 * the same. */
export function Pips({ pips }: { pips: boolean[] }) {
  return (
    <span aria-hidden="true" style={{ display: 'flex', gap: 'var(--space-1)', flex: 'none' }}>
      {pips.map((on, i) => (
        <span
          key={i}
          style={{
            width: '8px',
            height: '8px',
            borderRadius: 'var(--radius-full)',
            background: on ? 'var(--color-accent)' : 'none',
            boxShadow: on ? 'none' : 'var(--ring-outline)',
          }}
        />
      ))}
    </span>
  );
}
