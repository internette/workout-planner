// The profile, on about one screen (docs/specs/profile-and-settings.md, rules 1–4): who you are and your rank, then
// This week and Collections as rows that each open a page of their own. Settings opens from the gear by the title.
// It reads the `v` object built in Planner.tsx.
import type { ReactNode } from 'react';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { Card } from '@moonshot/design-system/card';
import { IconTileButton } from '@moonshot/design-system/icon-tile';
import { Stack } from '@moonshot/design-system/layout';
import { ListRow } from '@moonshot/design-system/list-row';
import { PageHeader } from '@moonshot/design-system/page-header';
import { Gear } from '@moonshot/design-system/icons';
import { SectionLabel } from '@moonshot/design-system/typography';
import { ProfileHeaderCard } from '@/frontend/features/profile/ProfileHeaderCard';
import { achievementsMeta, bossesMeta, moonwalkRows, programMeta, programsMeta, questsMeta } from './profileRows';

/** One of the page's sections: its small-capital name over one card of rows, each under a line but the first. */
function Section({ title, rows }: { title: string; rows: ReactNode[] }) {
  return (
    <section aria-label={title}>
      <SectionLabel label={title} tone="ink" />
      <Card pad="none" style={{ padding: '0 var(--space-4)', marginTop: 'var(--space-3)' }}>
        {rows.map((r, i) => (
          <div key={i} style={i ? { borderTop: '1px solid var(--color-line)' } : undefined}>
            {r}
          </div>
        ))}
      </Card>
    </section>
  );
}

export function ProfileScreen({ v }: { v: PlannerVals }) {
  const p = v.profileProgram;
  const thisWeek: ReactNode[] = [
    <ListRow
      key="quests"
      variant="plain"
      title="Quests"
      meta={questsMeta({ weekLabel: v.questsDoneLabel, weekHas: !!v.wkHas, allTimeLabel: v.questsClearedLabel, allTimeHas: !!v.questsHas })}
      onClick={v.goQuests}
    />,
  ];
  if (p)
    thisWeek.push(
      'lastLine' in p ? (
        <ListRow key="program" variant="plain" title="No program running" meta={p.lastLine} onClick={p.open} />
      ) : (
        <ListRow key="program" variant="plain" title={p.name} meta={programMeta(p.place, p.nextLine)} onClick={p.open} />
      ),
    );
  const latest = v.achLatest[0];
  const collections: ReactNode[] = [
    <ListRow key="bosses" variant="plain" title="Bosses" meta={bossesMeta(v.bossesLabel, v.bossFightingName)} onClick={v.goBosses} />,
    <ListRow key="ach" variant="plain" title="Achievements" meta={achievementsMeta(v.achLabel, latest ? { name: latest.name, when: latest.when } : null)} onClick={v.goAchievements} />,
  ];
  if (v.moonwalkReady)
    for (const r of moonwalkRows({
      found: v.sbFound,
      total: v.sbTotal,
      held: v.charmsReady ? v.mcHeld.reduce((n, c) => n + c.count, 0) : 0,
      recipes: v.charmsReady ? v.mcKnown : '',
      charmsReady: !!v.charmsReady,
    }))
      collections.push(<ListRow key={r.key} variant="plain" title={r.title} meta={r.meta} onClick={r.key === 'charms' ? v.goCharms : v.goStarbook} />);
  if (p) collections.push(<ListRow key="runs" variant="plain" title="All your programs" meta={programsMeta(p.count, p.running)} onClick={p.openAll} />);
  return (
    <div>
      {/* Settings is a page of its own: the gear at the end of the title opens it. */}
      <PageHeader
        title="Profile"
        action={
          <IconTileButton size="sm" aria-label="Settings" onClick={v.goSettings}>
            <Gear color="var(--color-accent)" size={20} />
          </IconTileButton>
        }
        style={{ marginBottom: 'var(--space-4)' }}
      />
      <Stack gap={6}>
        <ProfileHeaderCard v={v} />
        <Section title="This week" rows={thisWeek} />
        <Section title="Collections" rows={collections} />
      </Stack>
    </div>
  );
}
