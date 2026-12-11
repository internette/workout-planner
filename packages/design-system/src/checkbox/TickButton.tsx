import { Pressable } from '../buttons';
import { Tick } from './Tick';

export interface TickButtonProps {
  on: boolean;
  onToggle: () => void;
  /** What ticking it does, for screen readers: "Mark Bench Press done". */
  label: string;
}

/** The tick, large, as a button of its own: ticking something off at the end of its row, such as an exercise in a
 * session. Says whether it's on (aria-pressed); its tap area is 44px. */
export function TickButton({ on, onToggle, label }: TickButtonProps) {
  return (
    <Pressable onClick={onToggle} aria-pressed={on} aria-label={label} hit style={{ marginLeft: 'auto', display: 'flex', flex: 'none', borderRadius: 'var(--radius-sm)' }}>
      <Tick on={on} size="lg" />
    </Pressable>
  );
}
