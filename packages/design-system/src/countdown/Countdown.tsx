import type { ReactNode } from 'react';
import { Text } from '../typography';
import styles from './countdown.module.css';

export interface CountdownProps {
  /** How much time is left, out of 100: the ring drains as it falls. */
  pct: number;
  /** The time left, "0:29". */
  label: string;
  /** The whole time, "0:45", shown as "of 0:45". */
  total: string;
  /** Seconds left, so its last three can pulse. */
  secLeft: number;
  /** The ring's color: work (the accent) for something under way, such as a timed set; rest (periwinkle) for a
   * break. */
  tone: 'work' | 'rest';
  /** Beside the ring: what this is ("Now" or "Up next"), a name and a line under it. */
  eyebrow: ReactNode;
  name: ReactNode;
  line?: ReactNode;
}

const R = 84;
const C = 2 * Math.PI * R;

/** A clock running out: a small ring with the time left inside, and what it's for beside it. The same for a timed set
 * and a rest, apart from the color. Not read out each second; the start and end are announced instead. */
export function Countdown({ pct, label, total, secLeft, tone, eyebrow, name, line }: CountdownProps) {
  const last = secLeft > 0 && secLeft <= 3;
  return (
    <div className={styles.row}>
      <div className={last ? styles.ring + ' ' + styles.last : styles.ring} aria-hidden="true">
        <svg viewBox="0 0 196 196">
          <circle cx="98" cy="98" r={R} fill="none" stroke="var(--color-mist)" strokeWidth="14" />
          <circle
            className={styles.arc}
            cx="98"
            cy="98"
            r={R}
            fill="none"
            stroke={tone === 'work' ? 'var(--color-accent)' : 'var(--color-periwinkle)'}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - Math.max(0, Math.min(100, pct)) / 100)}
          />
        </svg>
        <div className={styles.time}>
          <span className={styles.digits}>{label}</span>
          <span className={styles.of}>of {total}</span>
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        <Text variant="micro" tone="slate" as="div">
          {eyebrow}
        </Text>
        <Text variant="subheading" as="div" style={{ marginTop: 'var(--space-1)' }}>
          {name}
        </Text>
        {line ? (
          <Text variant="body" tone="muted" as="div" style={{ marginTop: 'var(--space-1)' }}>
            {line}
          </Text>
        ) : null}
      </div>
    </div>
  );
}
