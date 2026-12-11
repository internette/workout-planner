import { forwardRef, type ElementType, type HTMLAttributes } from 'react';
import styles from './card.module.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** The element to render. A card that is clicked should be a button; a modal is a dialog. */
  as?: 'div' | 'section' | 'aside' | 'article' | 'button' | 'dialog';
  /** Inner spacing: xs 16, sm 20, md 24, lg 28 px. */
  pad?: 'none' | 'xs' | 'sm' | 'md' | 'lg';
  /** raised: a card on the page. overlay: a dialog, menu or popover floating above it. */
  elevation?: 'raised' | 'overlay';
  /** What it is filled with. surface (the default): white, raised off the page. inset: a quiet box in the page
   * color with no shadow, for a summary inside a sheet or another card. tint: the accent tint, flat, for a card that
   * invites an action. gem: the soft gem gradient, flat, for a moment worth marking. Use gem once per screen. */
  variant?: 'surface' | 'inset' | 'tint' | 'gem';
  /** Makes the card a clickable surface that lifts on hover. Pair with as="button". */
  interactive?: boolean;
  /** With as="button": the card can't be pressed. */
  disabled?: boolean;
}

export const Card = forwardRef<HTMLElement, CardProps>(function Card(
  { as = 'div', pad = 'md', elevation = 'raised', variant = 'surface', interactive, className, ...rest },
  ref,
) {
  const Tag = as as ElementType;
  const classes = [styles.card, styles[elevation], variant !== 'surface' && styles[variant], pad !== 'none' && styles[`pad-${pad}`], interactive && styles.interactive, className]
    .filter(Boolean)
    .join(' ');
  return <Tag ref={ref} className={classes} {...(as === 'button' ? { type: 'button' } : {})} {...rest} />;
});
