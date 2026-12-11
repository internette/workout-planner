import type { CSSProperties, ElementType, ReactNode } from 'react';
import { Text } from '../typography';
import styles from './empty-state.module.css';

// The title's text style for each size. The medallion's size and the spacing are in empty-state.module.css.
const sizes = {
  // A whole screen with nothing on it yet: the first visit, a rest day.
  lg: { title: 'title' },
  // A section with nothing in it, inside a screen that has other things: an empty week.
  md: { title: 'heading' },
} as const;

export interface EmptyStateProps {
  /** The picture in the medallion: a Gem, a Moon, a Check. Drawn at about half the medallion's width. */
  icon: ReactNode;
  /** The medallion's fill: white (surface, the default), or the soft gem gradient. */
  medallion?: 'surface' | 'gem';
  title: ReactNode;
  /** The title's element: h2 by default. */
  titleAs?: ElementType;
  /** What's missing, and what to do about it. One or two sentences. */
  description?: ReactNode;
  /** The buttons under the description. */
  actions?: ReactNode;
  size?: keyof typeof sizes;
  /** On the soft gem gradient panel, for an empty section among others; otherwise open on the page. */
  panel?: boolean;
  /** Decoration placed over it, such as twinkling sparkles (position them absolutely). Hidden from screen readers. */
  decoration?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

/** Nothing here yet, and what to do about it: a medallion, a title, a line of explanation and the way forward. */
export function EmptyState({
  icon,
  medallion = 'surface',
  title,
  titleAs = 'h2',
  description,
  actions,
  size = 'lg',
  panel,
  decoration,
  style,
  className,
}: EmptyStateProps) {
  const s = sizes[size];
  const box = [panel ? styles.panel : styles.open, styles[size], className].filter(Boolean).join(' ');
  return (
    <div className={box} style={style}>
      {decoration ? <span aria-hidden="true">{decoration}</span> : null}
      <div className={medallion === 'gem' ? `${styles.medallion} ${styles.gem}` : styles.medallion}>{icon}</div>
      <Text variant={s.title} as={titleAs} className={styles.title}>
        {title}
      </Text>
      {description ? (
        size === 'lg' ? (
          <p className={`${styles.description} ${styles.lead}`}>{description}</p>
        ) : (
          <Text variant="body" as="p" tone="slate" className={styles.description}>
            {description}
          </Text>
        )
      ) : null}
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}
