import type { CSSProperties, ReactNode } from 'react';
import { Pressable } from '../buttons';
import { Card } from '../card';
import { ChevronDown, ChevronRight, Plus } from '../icons';
import { IconTile } from '../icon-tile';
import { Text, type TextTone } from '../typography';
import { cx } from '../utils/cx';
import styles from './list-row.module.css';

export interface ListRowProps {
  title: ReactNode;
  /** The muted line under the title, e.g. "Mon · 6 exercises". */
  meta?: ReactNode;
  /** A small line above the title: text is drawn in small capitals in `eyebrowTone`; anything else as it is. */
  eyebrow?: ReactNode;
  eyebrowTone?: TextTone;
  /** An icon, drawn on a flat 34px tile at the start. */
  icon?: ReactNode;
  /** Something else at the start in place of `icon`, such as a larger tinted tile. */
  leading?: ReactNode;
  /** Under the muted line, such as a Chip. */
  tag?: ReactNode;
  /** How it stands, as a word (a Chip at size xs: "Done", "Not done"), at the end in place of the chevron. */
  status?: ReactNode;
  /** Where the icon and the end sit beside the text: `center` (the default), or `top`, beside the eyebrow and title,
   * for a row with an eyebrow and a line, such as a workout. */
  align?: 'center' | 'top';
  /** What pressing it does: open something (a chevron, the default) or add something (a plus). `none` draws nothing. */
  end?: 'open' | 'add' | 'none';
  /** Opens and closes something under it in place: a chevron that turns over, and `aria-expanded`. Overrides `end`. */
  expanded?: boolean;
  /** A separate button at the end, beside the row, such as a round add. Then the row itself draws no chevron. */
  action?: ReactNode;
  /** `card` (the default) is a card of its own, in a column of them 8px apart; `plain` sits inside a shared card or
   * sheet, at least 52px tall. */
  variant?: 'card' | 'plain';
  onClick?: () => void;
  /** Can't be picked: dimmed, with nothing at the end. */
  disabled?: boolean;
  /** What a screen reader calls it, where the title, eyebrow and meta wouldn't read well run together. */
  'aria-label'?: string;
  /** Under the row, inside its card, such as a progress bar. */
  children?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

/** A row in a list you press to open or add something: an optional icon, a title with a muted line, and a chevron or
 * plus at the end. Import it from @moonshot/design-system/list-row. */
export function ListRow({
  title,
  meta,
  eyebrow,
  eyebrowTone = 'accent',
  icon,
  leading,
  tag,
  status,
  align = 'center',
  end = 'open',
  action,
  expanded,
  variant = 'card',
  onClick,
  disabled,
  'aria-label': label,
  children,
  style,
  className,
}: ListRowProps) {
  const has = (x: ReactNode) => x != null && x !== false && x !== '';
  const start = leading ?? (icon ? <IconTile as="span" size="xs" variant="flat">{icon}</IconTile> : null);
  const mark =
    has(status) ? status : disabled || action ? null : expanded !== undefined ? (
      <ChevronDown color="var(--color-muted)" size={16} className={expanded ? styles.turned : undefined} />
    ) : end === 'none' ? null : end === 'add' ? (
      <Plus color="var(--color-accent-deep)" size={16} />
    ) : (
      <ChevronRight color="var(--color-muted)" size={16} />
    );
  const inner = (
    <span className={cx(styles.row, align === 'top' && styles.top)}>
      {start}
      <span className={styles.text}>
        {has(eyebrow) ? (
          typeof eyebrow === 'string' ? (
            <Text variant="micro" tone={eyebrowTone} as="span" className={styles.line}>
              {eyebrow}
            </Text>
          ) : (
            eyebrow
          )
        ) : null}
        <Text variant="subheading" tone="ink" as="span" className={styles.line}>
          {title}
        </Text>
        {has(meta) ? (
          <Text variant="body" tone="muted" as="span" className={styles.meta}>
            {meta}
          </Text>
        ) : null}
        {has(tag) ? <span className={styles.tag}>{tag}</span> : null}
      </span>
      {mark ? <span className={styles.end}>{mark}</span> : null}
    </span>
  );

  const row =
    variant === 'card' ? (
      <Card
        as="button"
        interactive
        pad="sm"
        disabled={disabled}
        onClick={onClick}
        aria-label={label}
        aria-expanded={expanded}
        className={cx(styles.card, disabled && styles.disabled, !action && className)}
        style={action ? undefined : style}
      >
        {inner}
        {children ? <span className={styles.below}>{children}</span> : null}
      </Card>
    ) : (
      <Pressable
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        aria-expanded={expanded}
        className={cx(styles.plain, disabled && styles.disabled, !action && className)}
        style={action ? undefined : style}
      >
        {inner}
        {children ? <span className={styles.below}>{children}</span> : null}
      </Pressable>
    );

  if (!action) return row;
  return (
    <div className={cx(styles.withAction, className)} style={style}>
      {row}
      {action}
    </div>
  );
}
