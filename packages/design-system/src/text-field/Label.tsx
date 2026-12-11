import type { CSSProperties, ReactNode } from 'react';
import { Text, textTones, type TextTone } from '../typography';
import styles from './text-field.module.css';

export interface LabelProps {
  children: ReactNode;
  /** field (the default): the caption over a form control or a group of them. above: over a name, saying what kind
   * of thing it is (a warm-up, a stretch) or where it belongs (its program). inline: the same, beside the words
   * before it, where a row has no room above. */
  placement?: 'field' | 'above' | 'inline';
  /** The color. Muted over a field; the accent above or beside a name, or muted for where something belongs. */
  tone?: TextTone;
  /** field only: a quieter aside after the label, such as a unit: "(miles)". */
  note?: ReactNode;
  /** field only: render as a <label> for a control (pass htmlFor), or a plain <span> heading for a group. */
  as?: 'span' | 'label';
  htmlFor?: string;
  /** Hide it from screen readers, where the control it heads already says the same in its own name. */
  'aria-hidden'?: boolean | 'true';
  style?: CSSProperties;
}

/** The small capitals line: over a field, or over or beside a name. Write it in normal case; it is shown in
 * capitals. */
export function Label({ children, placement = 'field', tone, note, as: Tag = 'span', htmlFor, style, 'aria-hidden': hidden }: LabelProps) {
  if (placement !== 'field') {
    const inline = placement === 'inline';
    return (
      <>
        {/* A real space, so it isn't read run together with the words before it. */}
        {inline ? ' ' : null}
        <Text
          variant="micro"
          as="span"
          aria-hidden={hidden}
          tone={tone ?? 'accent'}
          style={{
            ...(inline
              ? { display: 'inline-block', marginLeft: 'var(--space-1)', verticalAlign: 'middle' }
              : { display: 'block', marginBottom: 'var(--space-1)' }),
            ...style,
          }}
        >
          {children}
        </Text>
      </>
    );
  }
  return (
    <Tag
      className={styles.caption}
      htmlFor={Tag === 'label' ? htmlFor : undefined}
      aria-hidden={hidden}
      style={tone ? { color: textTones[tone], ...style } : style}
    >
      {children}
      {note ? <span className={styles.note}> {note}</span> : null}
    </Tag>
  );
}
