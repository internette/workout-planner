import { Label } from '@moonshot/design-system/text-field';

/** Above a session's name, on the calendar: the program it's part of, quietly, then what kind of workout it is
 * ("Warm-up · Lifting"; see typeLabelOf). */
export function SessionTags({ program, type }: { program?: string | null; type: string }) {
  return (
    <>
      {program ? <Label placement="above" tone="muted">{program}</Label> : null}
      <Label placement="above">{type}</Label>
    </>
  );
}
