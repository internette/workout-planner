import { Button } from '@moonshot/design-system/buttons';
import { ChevronLeft } from '@moonshot/design-system/icons';

// Back, named for where it goes ("‹ Calendar", "‹ Spellbook", "‹ Upper Push"). Every inner screen starts with one.
export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      tone="neutral"
      variant="ghost"
      size="sm"
      onClick={onClick}
      data-back
      aria-label={'Back to ' + label}
      style={{ marginLeft: 'calc(-1 * var(--space-2))', padding: '0 var(--space-2)', minWidth: 0, maxWidth: '60%', flex: '0 1 auto' }}
    >
      <ChevronLeft color="var(--color-slate)" strokeWidth={2.2} size={17} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </Button>
  );
}
