import type { CSSProperties, ReactNode } from 'react';
import { Text, type TextTone } from '../typography';
import styles from './stat.module.css';

// The value's text style for each size. The gaps are in stat.module.css.
const sizes = {
  md: { variant: 'subheading' },
  lg: { variant: 'heading' },
  xl: { variant: 'title' },
} as const;

export interface StatProps {
  /** The small capitals label above the value, e.g. "DISTANCE". */
  label: ReactNode;
  value: ReactNode;
  /** A unit written after the value, smaller and muted, e.g. "sessions". Passing one (even empty) sets the value
   * on a baseline row with it, so a row of stats lines up whether or not each has a unit. */
  unit?: ReactNode;
  /** A line under the value, e.g. "of 14 mi planned". */
  note?: ReactNode;
  /** md (the default) in a card or a row of several (a ride's stats, a mood), lg for an exercise's numbers, xl
   * for a page's headline figures (Profile). */
  size?: keyof typeof sizes;
  /** The label's color: subtle by default, muted where it sits on a tinted card. */
  labelTone?: TextTone;
  style?: CSSProperties;
  className?: string;
}

/** A labelled figure: a micro label, the value under it, and optionally a unit and a note. */
export function Stat({ label, value, unit, note, size = 'md', labelTone = 'muted', style, className }: StatProps) {
  const { variant } = sizes[size];
  return (
    <div style={style} className={[styles[size], className].filter(Boolean).join(' ') || undefined}>
      <Text variant="micro" as="div" tone={labelTone}>
        {label}
      </Text>
      {unit !== undefined ? (
        <div className={`${styles.value} ${styles.withUnit}`}>
          <Text variant={variant} tone="ink">
            {value}
          </Text>
          <Text variant="small" tone="muted" weight="medium">
            {unit}
          </Text>
        </div>
      ) : (
        <Text variant={variant} as="div" tone="ink" className={styles.value}>
          {value}
        </Text>
      )}
      {note ? (
        <Text variant="body" as="div" tone="muted" className={styles.note}>
          {note}
        </Text>
      ) : null}
    </div>
  );
}
