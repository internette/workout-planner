import type { ReactNode } from 'react';
import { Check } from '../icons';
import { Text } from '../typography';
import { cx } from '../utils/cx';
import styles from './checklist.module.css';

/** How far along one item is: met (a filled tick), part (half filled: started, not there yet) or open (an empty ring). */
export type ChecklistState = 'met' | 'part' | 'open';

export interface ChecklistItem {
  /** Unique within the list. */
  id: string;
  state: ChecklistState;
  /** What it asks for: "Scapular Pull-Up 3 × 8, twice in 2 weeks". */
  title: ReactNode;
  /** Where you are on it, under the title: "Dec 11 and Dec 16", "Best 22 sec (Dec 16). 8 sec to go." */
  detail?: ReactNode;
  /** A short note at the end of the row: where it comes from ("From your logs", "Quick check"), or "Passed". */
  note?: ReactNode;
}

export interface ChecklistProps {
  items: ChecklistItem[];
  /** `plain` (the default) sits in a card or sheet, rows split by hairlines; `compact` drops the hairlines and tightens
   * the rows, for a short list under a heading on the Finish sheet. */
  variant?: 'plain' | 'compact';
  /** What a screen reader calls the list, e.g. "Signs for slow lowers". */
  'aria-label'?: string;
  className?: string;
}

const STATE_WORDS: Record<ChecklistState, string> = { met: 'Done', part: 'Started', open: 'Not yet' };

/** The mark at the start of a row. Each state has a shape of its own, not only a color. */
export function ChecklistMark({ state }: { state: ChecklistState }) {
  return (
    <span className={cx(styles.mark, styles[state])} aria-hidden="true">
      {state === 'met' ? <Check color="var(--color-surface)" strokeWidth={3} size={12} /> : null}
    </span>
  );
}

/** A list of things to meet, each with a mark (met, started, not yet), what it asks for, where you are on it, and a
 * short note. Readiness signs, Trial results and "Build these first" use it. Import it from
 * @moonshot/design-system/checklist. Read only: rows aren't buttons. */
export function Checklist({ items, variant = 'plain', 'aria-label': label, className }: ChecklistProps) {
  return (
    <ul className={cx(styles.list, styles[variant], className)} aria-label={label}>
      {items.map((it) => (
        <li key={it.id} className={styles.row}>
          <ChecklistMark state={it.state} />
          <span className={styles.text}>
            <span className="sr-only">{STATE_WORDS[it.state]}: </span>
            <Text variant="strong" as="span" className={styles.line}>
              {it.title}
            </Text>
            {it.detail ? (
              <Text variant="small" tone="muted" as="span" className={styles.line}>
                {it.detail}
              </Text>
            ) : null}
          </span>
          {it.note ? (
            <Text variant="small" tone="muted" as="span" className={styles.note}>
              {it.note}
            </Text>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
