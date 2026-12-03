import { Stepper } from '@moonshot/design-system/stepper';

export interface WeightStep {
  /** Pounds a tap changes it by: 5, or 10 for a machine or cable. */
  step: number;
  less: () => void;
  more: () => void;
  /** Whose weight, for screen readers: "Bench Press". */
  name: string;
}

/**
 * An exercise's weight in Edit, with − and + either side, so it can go up a step (or be typed) without opening the
 * exercise. sm in a closed row, lg in the open exercise.
 */
export function WeightStepper({
  weight,
  s,
  onType,
  size = 'sm',
}: {
  weight: string;
  s: WeightStep;
  onType: (text: string) => void;
  size?: 'sm' | 'lg';
}) {
  return (
    <Stepper
      size={size}
      value={weight}
      onChange={onType}
      onLess={s.less}
      onMore={s.more}
      label={s.name + ' weight in pounds'}
      lessLabel={s.step + ' lb less on ' + s.name}
      moreLabel={s.step + ' lb more on ' + s.name}
      unit="lb"
      placeholder="0"
    />
  );
}
