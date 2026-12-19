import { forwardRef, type ElementType, type HTMLAttributes } from 'react';
import { cx } from '../utils/cx';
import styles from './layout.module.css';

/** A step of the spacing scale (0 for none): 1 is 4px up to 7 at 28px. */
export type Gap = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

type Tag = 'div' | 'section' | 'span' | 'ul' | 'ol' | 'li' | 'header' | 'footer' | 'nav' | 'aside';

interface Base extends HTMLAttributes<HTMLElement> {
  /** The element to render. `span` for a row inside a line of text or a button. */
  as?: Tag;
  /** The space between children, a step of the spacing scale. */
  gap?: Gap;
}

export interface RowProps extends Base {
  /** How children line up across the row: their tops, middles (the default), bottoms, their text's baseline, or
   * stretched to the tallest. */
  align?: 'start' | 'center' | 'end' | 'baseline' | 'stretch';
  /** Where the children sit along it: packed at the start (the default), centered, at the end, or spread apart with
   * the space between. */
  justify?: 'start' | 'center' | 'end' | 'between';
  /** Lets children wrap onto a second line on a narrow screen. A wrapped row uses `gap` between lines too. */
  wrap?: boolean;
}

export interface StackProps extends Base {
  /** How children line up across the column: stretched full width (the default), or at the start, middle or end. */
  align?: 'stretch' | 'start' | 'center' | 'end';
}

/** Children side by side, `gap` apart. Import it from @moonshot/design-system/layout. */
export const Row = forwardRef<HTMLElement, RowProps>(function Row(
  { as = 'div', gap = 2, align = 'center', justify = 'start', wrap, className, ...rest },
  ref,
) {
  const T = as as ElementType;
  return (
    <T
      ref={ref}
      className={cx(styles.row, styles[`gap${gap}`], styles[`align-${align}`], styles[`justify-${justify}`], wrap && styles.wrap, className)}
      {...rest}
    />
  );
});

/** Children one under another, `gap` apart. Import it from @moonshot/design-system/layout. */
export const Stack = forwardRef<HTMLElement, StackProps>(function Stack({ as = 'div', gap = 2, align = 'stretch', className, ...rest }, ref) {
  const T = as as ElementType;
  return <T ref={ref} className={cx(styles.stack, styles[`gap${gap}`], styles[`align-${align}`], className)} {...rest} />;
});
