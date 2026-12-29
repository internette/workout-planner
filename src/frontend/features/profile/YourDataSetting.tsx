'use client';

import { useState } from 'react';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { Button } from '@moonshot/design-system/buttons';
import { Text } from '@moonshot/design-system/typography';
import { SettingsCard } from './SettingsCard';

/**
 * Profile → Settings: download everything, so it's never stuck in the app. The spreadsheet has a row per set of every
 * workout done; the backup has everything. Both are made on the device from the plan already loaded, so they work
 * offline. On a phone they go to the share sheet, else they download.
 */
export function YourDataSetting({ v }: { v: PlannerVals }) {
  const [busy, setBusy] = useState<'csv' | 'json' | null>(null);
  const [error, setError] = useState('');
  const run = async (what: 'csv' | 'json') => {
    if (busy) return;
    setBusy(what);
    setError('');
    try {
      await (what === 'csv' ? v.exportSpreadsheet() : v.exportBackup());
    } catch {
      setError('Couldn’t make the file. Try again.');
    }
    setBusy(null);
  };
  return (
    <SettingsCard title="Your data">
      <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0', textWrap: 'pretty' }}>
        Every workout you’ve done, with each set’s weight and reps, your Chronicle and your personal bests. The spreadsheet
        opens in Numbers, Excel or Google Sheets; the backup keeps everything.
      </Text>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
        <Button tone="secondary" size="md" onClick={() => void run('csv')} disabled={!!busy}>
          {busy === 'csv' ? 'Making it…' : 'Spreadsheet'}
        </Button>
        <Button tone="secondary" size="md" onClick={() => void run('json')} disabled={!!busy}>
          {busy === 'json' ? 'Making it…' : 'Backup'}
        </Button>
      </div>
      <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
        {v.exportSummary}
      </Text>
      {error ? (
        <Text variant="body" tone="danger" as="p" role="alert" style={{ margin: 'var(--space-2) 0 0' }}>
          {error}
        </Text>
      ) : null}
    </SettingsCard>
  );
}
