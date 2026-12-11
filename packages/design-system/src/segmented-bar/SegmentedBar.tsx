import type { CSSProperties } from 'react';
import { Text } from '../typography';
import styles from './segmented-bar.module.css';

export interface SegmentedBarSegment {
  name: string;
  /** How long it is, in `unit`s: its share of the bar. */
  length: number;
}

export interface SegmentedBarProps {
  /** The parts, in order, such as a program's blocks. Each is as long as its length. */
  segments: SegmentedBarSegment[];
  /** What length counts, said in the key: e.g. { one: 'week', other: 'weeks' } for "3 weeks". Leave it out to show
   * just the names. */
  unit?: { one: string; other: string };
  /** Where you are, in units from the start of the first segment (2.5 = halfway through the third). Leave it out
   * when nothing is under way. */
  at?: number | null;
  style?: CSSProperties;
  className?: string;
}

/** A segment's fill: the accent at rising strength, so the segments read as one climb (the last at full strength). */
const fillOf = (i: number, of: number) => {
  if (of <= 1 || i === of - 1) return styles.full;
  return i === 0 ? styles.faint : styles.half;
};

const lengthText = (n: number, unit: SegmentedBarProps['unit']) => (unit ? `${n} ${n === 1 ? unit.one : unit.other}` : '');
const say = (s: SegmentedBarSegment, unit: SegmentedBarProps['unit']) => (unit ? `${s.name}, ${lengthText(s.length, unit)}` : s.name);

/** Parts of a whole as one bar, each as long as its length, with a key under it when there's more than one, and a
 * marker for where you are: a program's blocks and the week a run is in. */
export function SegmentedBar({ segments, unit, at, style, className }: SegmentedBarProps) {
  const total = segments.reduce((s, b) => s + b.length, 0) || 1;
  return (
    <div style={style} className={className}>
      <div className={styles.bar} role="img" aria-label={segments.map((b) => say(b, unit)).join('; ')}>
        {segments.map((b, i) => (
          <div key={i} className={[styles.block, fillOf(i, segments.length)].join(' ')} style={{ flex: b.length }} />
        ))}
      </div>
      {at != null ? (
        <div
          className={styles.marker}
          aria-hidden="true"
          style={{ '--at': Math.max(0, Math.min(100, (at / total) * 100)) + '%' } as CSSProperties}
        />
      ) : null}
      {segments.length > 1 ? (
        <div className={styles.key} aria-hidden="true">
          {segments.map((b, i) => (
            <span key={i} className={styles.keyItem}>
              <span className={[styles.dot, fillOf(i, segments.length)].join(' ')} />
              <Text variant="body" tone="muted">
                {unit ? `${b.name} · ${lengthText(b.length, unit)}` : b.name}
              </Text>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
