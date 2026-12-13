import { Dialog } from '@moonshot/design-system/dialog';
import { Button } from '@moonshot/design-system/buttons';
import { Text } from '@moonshot/design-system/typography';
import type { LastAskVals } from '@/frontend/shared/lastAsk';

/** "Pick up where you left off?": each lift that was different last time, the plan's numbers over last time's, then
 * "Use my last numbers" or "Keep the plan's". */
export function LastNumbersDialog({ ask }: { ask: LastAskVals | null | undefined }) {
  if (!ask) return null;
  return (
    <Dialog
      open
      onClose={ask.close}
      title={ask.title}
      description={ask.note}
      variant="sheet"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={ask.keep} aria-disabled={ask.busy || undefined}>
            Keep the plan’s
          </Button>
          <Button tone="primary" size="md" onClick={ask.use} aria-disabled={ask.busy || undefined}>
            {ask.busy ? ask.busyLabel : 'Use my last numbers'}
          </Button>
        </>
      }
    >
      <ul style={{ listStyle: 'none', margin: 'var(--space-3) 0 0', padding: 0 }}>
        {ask.rows.map((r) => (
          <li
            key={r.name}
            style={{
              borderTop: '1px solid var(--color-line)',
              padding: 'var(--space-2) 0',
            }}
          >
            <Text variant="strong" as="div">
              {r.name}
            </Text>
            <Text variant="small" tone="muted" as="div">
              {r.plan}
            </Text>
            <Text variant="small" tone="accent" weight="semibold" as="div">
              {r.last}
            </Text>
          </li>
        ))}
      </ul>
      {ask.moreLabel ? (
        <Button tone="secondary" variant="ghost" size="sm" onClick={ask.showMore}>
          {ask.moreLabel}
        </Button>
      ) : null}
    </Dialog>
  );
}
