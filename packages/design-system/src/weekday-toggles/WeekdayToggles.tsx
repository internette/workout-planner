import { Pressable } from '../buttons';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface WeekdayTogglesProps {
  /** Names the group for screen readers. */
  label: string;
  /** The weekdays turned on (0 = Sunday). */
  days: number[];
  onToggle: (day: number) => void;
  /** Each day's letter and its name for screen readers, Sunday first. English by default. */
  letters?: string[];
  names?: string[];
}

/** A week's days, Sunday first, each a round button that turns on or off: the days a workout goes on. */
export function WeekdayToggles({ label, days, onToggle, letters = LETTERS, names = NAMES }: WeekdayTogglesProps) {
  return (
    <div
      role="group"
      aria-label={label}
      // Seven across at any width: each shrinks on a narrow card rather than wrapping the week onto two lines.
      style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 40px))', gap: 'var(--space-1)' }}
    >
      {letters.map((letter, day) => {
        const on = days.includes(day);
        return (
          <Pressable
            key={day}
            aria-pressed={on}
            aria-label={names[day]}
            onClick={() => onToggle(day)}
            style={{
              width: '100%',
              aspectRatio: '1',
              borderRadius: 'var(--radius-full)',
              background: on ? 'var(--color-accent)' : 'var(--color-canvas)',
              color: on ? 'var(--color-surface)' : 'var(--color-muted)',
              textAlign: 'center',
              fontSize: 'var(--text-base)',
              fontWeight: 'var(--font-weight-bold)',
              transition: 'background-color var(--dur-state) var(--ease-standard), color var(--dur-state) var(--ease-standard)',
            }}
          >
            {letter}
          </Pressable>
        );
      })}
    </div>
  );
}
