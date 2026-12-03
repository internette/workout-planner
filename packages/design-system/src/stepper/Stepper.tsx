import { useState } from 'react';
import { Minus, Plus } from '../icons';
import styles from './stepper.module.css';
import { cx } from '../utils/cx';

export interface StepperProps {
  /** The number as typed: "40", or "" for none. */
  value: string;
  /** Typed in: the box's new text. The caller keeps only what makes a number. */
  onChange: (text: string) => void;
  /** A step down and a step up (5 lb, a rep). */
  onLess: () => void;
  onMore: () => void;
  /** What the number is, for screen readers: "Weight in pounds", "Bench Press weight in pounds". */
  label: string;
  /** What − and + do, for screen readers: "5 lb lighter", "One rep more". */
  lessLabel: string;
  moreLabel: string;
  /** After the number, e.g. "lb". */
  unit?: string;
  /** The keyboard a phone shows: decimal for a weight, numeric for reps. */
  inputMode?: 'decimal' | 'numeric';
  /** lg (44px buttons) in a form or on a set; sm (36px, still a 44px tap) in a row of a list. */
  size?: 'sm' | 'lg';
  placeholder?: string;
  className?: string;
}

/**
 * − , the number, and +: a number stepped a step at a time, or tapped and typed in. The buttons are round in the
 * theme color; the number is underlined with dashes, and solid on a tint while it's typed in. Import it from
 * @moonshot/design-system/stepper.
 */
export function Stepper({
  value,
  onChange,
  onLess,
  onMore,
  label,
  lessLabel,
  moreLabel,
  unit,
  inputMode = 'decimal',
  size = 'lg',
  placeholder,
  className,
}: StepperProps) {
  const icon = size === 'lg' ? 18 : 16;
  // After a tap on − or +, the new number is read out; while it's typed, nothing is (the box already says it).
  const [stepped, setStepped] = useState(false);
  return (
    <span role="group" aria-label={label} className={cx(styles.stepper, styles[size], className)}>
      <button type="button" className={styles.step} onClick={() => {
          setStepped(true);
          onLess();
        }} aria-label={lessLabel}>
        <Minus color="currentColor" size={icon} strokeWidth={2.6} />
      </button>
      <label className={styles.field}>
        <input
          className={styles.input}
          inputMode={inputMode}
          enterKeyHint="done"
          aria-label={label}
          value={value}
          placeholder={placeholder}
          onChange={(ev) => {
            setStepped(false);
            onChange(ev.target.value);
          }}
          onFocus={(ev) => ev.currentTarget.select()}
        />
        {unit ? (
          <span className={styles.unit} aria-hidden="true">
            {unit}
          </span>
        ) : null}
      </label>
      <button type="button" className={styles.step} onClick={() => {
          setStepped(true);
          onMore();
        }} aria-label={moreLabel}>
        <Plus color="currentColor" size={icon} strokeWidth={2.6} />
      </button>
      <span className="sr-only" aria-live="polite">
        {stepped && value ? value + (unit ? ' ' + unit : '') : ''}
      </span>
    </span>
  );
}
