import type { ReactNode } from 'react';
import { Button } from '../buttons';
import { ChevronLeft } from '../icons';
import { cx } from '../utils/cx';
import styles from './page-header.module.css';

export interface BackBarProps {
  /** Where Back goes, e.g. "Spellbook". */
  label: string;
  onBack: () => void;
  /** Buttons at the right, e.g. Edit. On the narrowest phones they drop their icons, so Back keeps room. */
  children?: ReactNode;
}

/** The top row of an inner page: Back, named for where it goes ("‹ Spellbook"), and the page's own actions at the
 * right. The PageHeader goes under it. */
export function BackBar({ label, onBack, children }: BackBarProps) {
  return (
    <div className={styles.bar}>
      <Button tone="neutral" variant="ghost" size="sm" onClick={onBack} data-back aria-label={'Back to ' + label} className={styles.back}>
        <ChevronLeft color="var(--color-slate)" strokeWidth={2.2} size={17} />
        <span className={styles.backLabel}>{label}</span>
      </Button>
      {children ? <span className={cx('bar-actions', styles.barActions)}>{children}</span> : null}
    </div>
  );
}
