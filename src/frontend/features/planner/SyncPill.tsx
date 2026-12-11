import { Chip } from '@moonshot/design-system/chip';
import { Button } from '@moonshot/design-system/buttons';
import { Popover } from '@moonshot/design-system/popover';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** No signal: a small pill at the top of every screen, "Offline · 4 waiting", and "Saved" for a moment once what was
 * waiting has gone through. Pressing it says what's waiting and offers to try again now (it also happens by itself
 * when the connection is back, or the app is opened again). It stays in view while the page scrolls. */
export function SyncPill({ v }: { v: PlannerVals }) {
  const pill = v.syncPill;
  const row = {
    position: 'sticky' as const,
    top: 'var(--space-2)',
    zIndex: 5,
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: 'var(--space-2)',
  };
  if (!pill) return null;
  const offline = pill.tone === 'offline';
  const d = v.syncDetail;
  const dot = (
    <span
      aria-hidden="true"
      style={{ width: 7, height: 7, borderRadius: '50%', marginRight: 'var(--space-1)', background: offline ? 'var(--color-periwinkle)' : 'var(--color-accent)' }}
    />
  );
  if (!offline)
    return (
      <div style={row} role="status">
        <Chip size="xs" tone="soft">
          {dot}
          {pill.text}
        </Chip>
      </div>
    );
  return (
    <div style={row}>
      <span role="status" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {pill.text}
      </span>
      <Popover
        open={v.syncPillOpen}
        onClose={() => v.setSyncPillOpen(false)}
        width={280}
        top={40}
        align="center"
        pad="sm"
        content={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
            <strong style={{ fontSize: 'var(--text-base)' }}>No connection</strong>
            {d.lines.length ? (
              <>
                <span>Saved on this device, and saved to your plan when you’re back online:</span>
                <ul style={{ margin: 0, paddingLeft: 'var(--space-4)' }}>
                  {d.lines.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </>
            ) : (
              <span>Workouts still work: sets, ticks, Finish and Chronicle entries are kept and saved when you’re back online.</span>
            )}
            {d.asOf ? <span style={{ color: 'var(--color-muted)' }}>Your plan is as of {d.asOf}. Editing workouts and programs needs a connection.</span> : null}
            <Button
              tone="secondary"
              size="xs"
              onClick={() => {
                v.setSyncPillOpen(false);
                v.resync();
              }}
            >
              Try again
            </Button>
          </div>
        }
      >
        <button
          type="button"
          aria-expanded={v.syncPillOpen}
          aria-label={pill.text + '. Show what’s waiting'}
          onClick={() => v.setSyncPillOpen(!v.syncPillOpen)}
          style={{ background: 'none', border: 0, padding: 'var(--space-2) 0', minHeight: 44, cursor: 'pointer', font: 'inherit' }}
        >
          <Chip size="xs" tone="neutral">
            {dot}
            {pill.text}
          </Chip>
        </button>
      </Popover>
    </div>
  );
}
