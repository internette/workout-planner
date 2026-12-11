import type { CSSProperties } from 'react';
import { GemPip } from '../icons/GemPip';

/** Where something stands: a day, a session. */
/** `shielded` is a missed day a streak shield covered: it keeps the streak without adding to it. */
export type DayStatus = 'done' | 'partly' | 'missed' | 'shielded' | 'planned' | 'rest';

export interface StatusDotProps {
  status: DayStatus;
  /** `sm` under a date (the week strip, the month grid, the legend); `md` at the end of a week row. */
  size?: 'sm' | 'md';
  /** Drawn on the accent color: a selected day. */
  selected?: boolean;
}

// Done is a filled dot, planned a ring, missed a hollow diamond (a shape of its own, not only a greyer ring), partly done
// a half-filled dot, shielded a small solid shield, and a rest day a short dash. The words are always beside it or in the control's name; this only shows it.
const SIZES = {
  sm: { dot: 6, partly: 8, missed: 7, shield: 9, rest: [8, 2] },
  md: { dot: 8, partly: 8, missed: 9, shield: 11, rest: [14, 2] },
};

/** Where a day or a session stands, as a small mark: done is a filled dot, planned a ring, missed a hollow diamond,
 * partly done a half-filled dot, shielded a small solid shield, and a rest day a short dash. Hidden from screen readers: say the status in words
 * beside it or in the control's name. */
export function StatusDot({ status, size = 'sm', selected = false }: StatusDotProps) {
  const s = SIZES[size];
  const ink = selected ? 'var(--color-surface)' : 'var(--color-slate)';
  if (status === 'shielded') {
    // Periwinkle, the streak shield's color, so it reads apart from the slate done dot and the grey missed diamond.
    const px = s.shield;
    return (
      <svg aria-hidden="true" width={px} height={Math.round(px * 1.15)} viewBox="0 0 16 18" style={{ flex: 'none', display: 'block' }}>
        <path d="M8 1 14.5 3.6v5c0 4.1-2.8 7.1-6.5 8.4C4.3 15.7 1.5 12.7 1.5 8.6v-5Z" fill={selected ? ink : 'var(--color-periwinkle-deep)'} />
      </svg>
    );
  }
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

export interface StepGemsProps {
  /** Steps reached so far, counting the one on screen: 3 of 6 lights three gems. */
  step: number;
  steps: number;
  /** Where they are, for screen readers: "Step 3 of 6", "Stop 2 of 7". */
  label: string;
}

/** Where someone is in a run of steps (a wizard, a tour): one gem per step, lit in the gem gradient once reached and
 * grey after. Read out as its `label`. */
export function StepGems({ step, steps, label }: StepGemsProps) {
  return (
    <span role="img" aria-label={label} style={{ display: 'flex', gap: 'var(--space-1)', flex: 'none' }}>
      {Array.from({ length: steps }, (_, i) => (
        <GemPip key={i} fill={i < step ? 'var(--gradient-gem)' : 'var(--color-line)'} />
      ))}
    </span>
  );
}
