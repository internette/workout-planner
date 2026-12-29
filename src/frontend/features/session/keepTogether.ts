const NBSP = '\u00a0';

/**
 * An exercise's line with each set and amount kept whole, so a narrow card never breaks "70 × 9" into "70 ×" and "9",
 * or "60 lb" into "60" and "lb". Spaces between the pieces stay ordinary, so the line still wraps between them.
 */
export const keepTogether = (line: string) =>
  line
    .replace(/(\d) × (?=\d)/g, `$1${NBSP}×${NBSP}`)
    .replace(/(\d) (?=(lb|kg|sec|min|reps?)\b)/g, `$1${NBSP}`);
