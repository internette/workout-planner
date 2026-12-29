import { forwardRef, type ButtonHTMLAttributes } from 'react';
import styles from './buttons.module.css';
import { cx } from '../utils/cx';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * What the button is for, and so its color. primary: the main action, solid. secondary: every other action, outlined
   * (a theme-color line on white).
   * neutral: quiet actions such as cancel and back. danger: destructive.
   */
  tone?: 'primary' | 'secondary' | 'neutral' | 'danger';
  /**
   * How it is drawn. solid (the default): filled. ghost: no fill, just the colored text, for low-emphasis actions.
   * link: just text, with no padding, underlined on hover and keyboard focus, for an action inside a sentence or a
   * quiet one like "+ 2 more" (its tap area is still 44px; primary and secondary take the deep accent, neutral the
   * muted grey in a lighter weight, danger red).
   *
   * Levels: one primary solid per screen for its main action; every other action secondary (outlined); link only
   * inside a line of text, a list row or a notice. Adding something is a secondary with a plus. Red solid only for the
   * final yes of an "are you sure?" dialog.
   */
  variant?: 'solid' | 'ghost' | 'link';
  /** sm and md are 44px tall (md with larger text), for cards, dialogs and bars; lg is 52px, for a screen's main
   * action; xs is a small text link such as Back (its tap area is still 44px with the `hit` class). */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  /** A glow in the accent under a primary button, for the one call to action on an empty screen. */
  glow?: boolean;
  /** The native button type: button (the default), submit or reset. */
  type?: 'button' | 'submit' | 'reset';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { tone = 'primary', variant = 'solid', size = 'md', fullWidth, glow, type = 'button', className, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        styles.base,
        styles[size],
        variant === 'link' ? styles['link-' + tone] : styles[tone],
        variant === 'link' && styles.link,
        variant === 'ghost' && styles.ghost,
        fullWidth && styles.fullWidth,
        glow && styles.glow,
        className,
      )}
      {...rest}
    />
  );
});
