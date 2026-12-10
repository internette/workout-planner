// Settings: a page of Profile's, at /profile/settings. How the app looks on this device, what shows during a workout,
// installing it, downloading your data, and the account, with deleting it last.
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { BackBar } from '@/frontend/components/BackBar';
import { PageHeader } from '@/frontend/components/PageHeader';
import { AccountCard } from '@/frontend/features/profile/AccountCard';
import { AppearanceSetting } from '@/frontend/features/profile/AppearanceSetting';
import { DeleteAccount } from '@/frontend/features/profile/DeleteAccount';
import { InstallSetting } from '@/frontend/features/profile/InstallSetting';
import { LiveSetting } from '@/frontend/features/profile/LiveSetting';
import { SettingsCard } from '@/frontend/features/profile/SettingsCard';
import { YourDataSetting } from '@/frontend/features/profile/YourDataSetting';
import { Button } from '@moonshot/design-system/buttons';
import { Text } from '@moonshot/design-system/typography';

export function SettingsScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack} />
      <PageHeader title="Settings" style={{ marginTop: 'var(--space-2)' }} />
      <SettingsCard title="Appearance" note="on this device">
        <AppearanceSetting won={v.bossWonKs ?? []} />
      </SettingsCard>
      <LiveSetting />
      <InstallSetting />
      <SettingsCard title="Getting started">
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
          Your name, color, what you train and when, and a program to begin with. Or a minute around the app.
        </Text>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
          <Button type="secondary" size="md" onClick={v.startSetup}>
            Customize your experience
          </Button>
          <Button type="secondary" size="md" onClick={v.startTour}>
            Take the tour
          </Button>
        </div>
      </SettingsCard>
      <YourDataSetting v={v} />
      {v.canSignOut ? (
        <>
          <AccountCard v={v} />
          <SettingsCard title="Delete account" danger>
            <DeleteAccount />
          </SettingsCard>
        </>
      ) : null}
    </div>
  );
}
