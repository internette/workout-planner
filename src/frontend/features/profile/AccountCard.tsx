import { Button } from '@moonshot/design-system/buttons';
import { SignOut } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import { SettingsCard } from './SettingsCard';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Settings → Account: who is signed in, and signing out. Deleting the account has its own card, last. */
export function AccountCard({ v }: { v: PlannerVals }) {
  return (
    <SettingsCard title="Account">
      <div
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}
      >
        <Text variant="body" as="p" tone="muted" style={{ flex: '1 1 180px', minWidth: '0', margin: '0' }}>
          {v.accountProvider ? 'Signed in with ' + v.accountProvider : 'Signed in'}
          {v.accountEmail ? (
            <>
              {' as '}
              <Text variant="strong" tone="ink" style={{ overflowWrap: 'anywhere' }}>
                {v.accountEmail}
              </Text>
            </>
          ) : null}
        </Text>
        <Button tone="danger" variant="ghost" size="sm" onClick={v.openSignOut} style={{ flex: 'none' }}>
          <SignOut size={16} />
          Sign out
        </Button>
      </div>
    </SettingsCard>
  );
}
