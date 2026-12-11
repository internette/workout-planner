import { useId, type ReactNode } from 'react';
import { Tick } from '../checkbox';
import { Text } from '../typography';
import styles from './choice-card.module.css';
import { cx } from '../utils/cx';

export interface ChoiceGroupProps {
  /** What the choice is about, for screen readers. */
  label: string;
  /** The cards in it each turn on and off (a group of ticks), instead of being one answer (a radio group). */
  multiple?: boolean;
  children: ReactNode;
}

/** Stacks ChoiceCards that answer one question. */
export function ChoiceGroup({ label, multiple, children }: ChoiceGroupProps) {
  return (
    <div role={multiple ? 'group' : 'radiogroup'} aria-label={label} className={styles.group}>
      {children}
    </div>
  );
}

interface Shared {
  checked: boolean;
  /** The option, in a few words. */
  title: ReactNode;
  /** One line under it: what it is, or what choosing it does. */
  description?: ReactNode;
  /** Before the text: an IconTile, say. */
  icon?: ReactNode;
  /** What the card sits on: another card (the default: it's drawn on the page color), or the page itself (it's white,
   * so it doesn't vanish into it). */
  surface?: 'card' | 'page';
  disabled?: boolean;
  /** Extra controls that belong to this option, such as a checkbox. Shown only while the card is chosen. */
  children?: ReactNode;
}

/** One answer of several, with a round dot before it. A radio underneath, so arrow keys move between the cards. */
interface Single extends Shared {
  multiple?: false;
  /** The same for every card in the group. */
  name: string;
  value: string;
  onChange: (value: string) => void;
}

/** One of several answers that can each be on or off, with its tick at the end. A checkbox underneath. */
interface Multiple extends Shared {
  multiple: true;
  name?: string;
  value?: string;
  onChange: (checked: boolean) => void;
}

export type ChoiceCardProps = Single | Multiple;

/** An answer to a question, as a card: one of several (a radio, the default), or with `multiple`, one of several that
 * can each be on or off (a tick). Native inputs underneath, so the keyboard and screen readers work as usual. */
export function ChoiceCard(props: ChoiceCardProps) {
  const { checked, title, description, icon, surface = 'card', disabled, children, name, value } = props;
  const descId = useId();
  const extra = checked && children ? <div className={styles.extra}>{children}</div> : null;
  const text = (
    <span className={styles.text}>
      <Text variant="subheading" tone="ink" as="span" className={styles.title}>
        {title}
      </Text>
      {description ? (
        <Text variant="body" tone="muted" as="span" id={descId} className={styles.description}>
          {description}
        </Text>
      ) : null}
    </span>
  );
  const input = (
    <input
      type={props.multiple ? 'checkbox' : 'radio'}
      className={styles.input}
      name={name}
      value={value}
      checked={checked}
      disabled={disabled}
      aria-describedby={description ? descId : undefined}
      onChange={(e) => {
        if (props.multiple === true) props.onChange(e.target.checked);
        else props.onChange(props.value);
      }}
    />
  );
  const card = cx(styles.card, props.multiple && styles.check, surface === 'page' && styles.onPage, checked && styles.checked, disabled && styles.disabled);

  // A tick card with nothing extra is a label all over, so a press anywhere on it toggles it.
  if (props.multiple && !extra) {
    return (
      <label className={card}>
        {input}
        {icon ? <span className={styles.icon}>{icon}</span> : null}
        {text}
        <Tick on={checked} size="md" />
      </label>
    );
  }
  return (
    <div className={cx(card, props.multiple && styles.stack)}>
      {/* The label, and the input inside it, cover only this head, so controls in `children` stay clickable. */}
      <label className={styles.head}>
        {input}
        {props.multiple ? null : <span className={styles.dot} aria-hidden="true" />}
        {icon ? <span className={styles.icon}>{icon}</span> : null}
        {text}
        {props.multiple ? <Tick on={checked} size="md" /> : null}
      </label>
      {extra}
    </div>
  );
}
