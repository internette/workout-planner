import type { CSSProperties, ReactNode } from 'react';
import { IconTile } from '../icon-tile';
import { Text } from '../typography';
import { cx } from '../utils/cx';
import styles from './page-header.module.css';

export interface PageHeaderProps {
  /** The page's heading, its h1. */
  title: ReactNode;
  /** `section` for a section's own page (Progress, the Spellbook, the Chronicle), at the top; `inner` for a page
   * reached from one, 20px under its BackBar. */
  level?: 'section' | 'inner';
  /** A small line above the title, e.g. "Exercise" or "Running · week 2 of 4". */
  eyebrow?: ReactNode;
  /** An icon on a tile before the title, e.g. the exercise's. */
  icon?: ReactNode;
  /** A muted count beside the title, e.g. "12 exercises". */
  count?: ReactNode;
  /** A button at the right of the title's line, e.g. "New entry". */
  action?: ReactNode;
  /** A line or two under it saying what the page is for. */
  intro?: ReactNode;
  style?: CSSProperties;
}

/** The top of a page: its title, with an optional small line above, icon, count, action and intro. Import it from
 * @moonshot/design-system/page-header. */
export function PageHeader({ title, level = 'section', eyebrow, icon, count, action, intro, style }: PageHeaderProps) {
  const has = (x: ReactNode) => x != null && x !== false && x !== '';
  return (
    <div className={level === 'inner' ? styles.inner : undefined} style={style}>
      <div className={cx(styles.head, icon ? styles.withIcon : undefined)}>
        {icon ? <IconTile as="span">{icon}</IconTile> : null}
        <div className={styles.titles}>
          {has(eyebrow) ? (
            <Text variant="micro" as="div" tone="slate" className={styles.eyebrow}>
              {eyebrow}
            </Text>
          ) : null}
          <div className={styles.titleLine}>
            <Text variant="title" as="h1" className={styles.title}>
              {title}
            </Text>
            {has(count) ? (
              <Text variant="strong" tone="muted">
                {count}
              </Text>
            ) : null}
          </div>
        </div>
        {action ? <span className={styles.action}>{action}</span> : null}
      </div>
      {has(intro) ? (
        <Text variant="body" as="p" tone="muted" className={styles.intro}>
          {intro}
        </Text>
      ) : null}
    </div>
  );
}
