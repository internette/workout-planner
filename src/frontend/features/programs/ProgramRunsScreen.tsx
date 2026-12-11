// Every program run, from the Profile: the one running, then the ones done (finished, or ended early), newest first.
// A running one opens its program; one that's done, its own page with the program as it ran. Another program is added
// (or a first one started) from here: picked from a sheet, then started in the program's Start sheet.
import { SearchBar } from '@moonshot/design-system/text-field';
import { Chip } from '@moonshot/design-system/chip';
import { ListRow } from '@moonshot/design-system/list-row';
import { Dialog } from '@moonshot/design-system/dialog';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { Button } from '@moonshot/design-system/buttons';
import { Plus } from '@moonshot/design-system/icons';
import { BackBar } from '@/frontend/components/BackBar';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { StartDialog } from './ProgramScreen';

type Row = NonNullable<PlannerVals['programRuns']>['done'][number];

function RunRow({ r }: { r: Row }) {
  return (
    <ListRow icon={r.svg} eyebrow={r.status} eyebrowTone={r.statusTone} title={r.name} meta={r.dates} onClick={r.open}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <ProgressBar value={r.pct} track="tint" style={{ flex: 1 }} />
        <Text variant="body" tone="muted" style={{ flex: 'none' }}>
          {r.done} of {r.total}
        </Text>
      </span>
    </ListRow>
  );
}

/** Picking a program to add: the person's own (those not running), then the built-in ones, each with its days. */
function AddDialog({ v }: { v: PlannerVals }) {
  const p = v.programAdd.picker;
  if (!p) return null;
  return (
    <Dialog
      open={p.open}
      onClose={p.cancel}
      title={p.title}
      variant="sheet"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={p.cancel}>
            Cancel
          </Button>
          <Button tone="secondary" size="md" onClick={p.newProgram} disabled={p.busy}>
            New program
          </Button>
        </>
      }
    >
      <div style={{ marginTop: 'var(--space-3)' }}>
        <SearchBar value={p.q} onChange={p.setQ} placeholder="Search programs" label="Search programs" onClear={p.clearQ} status="" />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', marginTop: 'var(--space-4)', maxHeight: '50vh', overflowY: 'auto' }}>
        {p.groups.map((g) => (
          <div key={g.label}>
            <SectionLabel list label={g.label} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {g.items.map((r) => (
                <ListRow
                  key={r.key}
                  variant="plain"
                  icon={r.svg}
                  title={r.name}
                  meta={r.meta + (r.days ? ' · ' + r.days : '')}
                  tag={r.tag ? <Chip tone={r.tag.tone} size="2xs">{r.tag.label}</Chip> : null}
                  onClick={r.pick}
                />
              ))}
            </div>
          </div>
        ))}
        {!p.groups.length ? (
          <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
            {p.noMatch}
          </Text>
        ) : null}
      </div>
    </Dialog>
  );
}

export function ProgramRunsScreen({ v }: { v: PlannerVals }) {
  const l = v.programRuns;
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack} />
      <Text variant="title" as="h1" style={{ margin: 'var(--space-5) 0 0' }}>
        Your programs
      </Text>
      {l.empty ? (
        <>
          <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
            None run yet. Start one and it shows here, and stays here once it’s done.
          </Text>
          <Button tone="secondary" size="md" onClick={v.programAdd.openPicker} style={{ marginTop: 'var(--space-4)' }}>
            {v.programAdd.label}
          </Button>
        </>
      ) : (
        <>
          <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
            {l.summary}
          </Text>
          <div style={{ marginTop: 'var(--space-5)' }}>
            {l.running.length ? <SectionLabel list label="Running" note={l.running.length > 1 ? String(l.running.length) : undefined} /> : null}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {l.running.map((r) => (
                <RunRow key={r.key} r={r} />
              ))}
              {/* Right under what's running: another one to run alongside it (or, with none running, one to start). */}
              <Button variant="dashed" size="md" fullWidth onClick={v.programAdd.openPicker}>
                <Plus color="var(--color-accent-deep)" size={14} />
                {v.programAdd.label}
              </Button>
            </div>
          </div>
          {l.done.length ? (
            <div style={{ marginTop: 'var(--space-5)' }}>
              <SectionLabel list label="Done" note={String(l.done.length)} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {l.done.map((r) => (
                  <RunRow key={r.key} r={r} />
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
      <AddDialog v={v} />
      <StartDialog v={v} />
    </div>
  );
}
