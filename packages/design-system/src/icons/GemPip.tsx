/** A small faceted gem, 10 × 14px, in any color or gradient: the mark of a rank, a quest kind, or a step in a row
 * of steps. `faded` steps it back, for one not reached yet. Decorative: say what it marks in words beside it. */
export function GemPip({ fill, faded = false }: { fill?: string; faded?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'block',
        width: 10,
        height: 14,
        flex: 'none',
        clipPath: 'polygon(50% 0,100% 35%,50% 100%,0 35%)',
        background: fill,
        opacity: faded ? 'var(--alpha-4)' : undefined,
      }}
    />
  );
}
