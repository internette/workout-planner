// A program's page: its blocks as one bar, each block's week (or, week by week, each of its weeks) and workouts, and starting, sharing and editing it.
import { WeekdayToggles } from '@moonshot/design-system/weekday-toggles';
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { ListRow } from '@moonshot/design-system/list-row';
import { Chip, ChipGroup } from '@moonshot/design-system/chip';
import { Dialog } from '@moonshot/design-system/dialog';
import { ChoiceCard, ChoiceGroup } from '@moonshot/design-system/choice-card';
import { SegmentedControl } from '@moonshot/design-system/segmented-control';
import { TextField, Label } from '@moonshot/design-system/text-field';
import { Stepper } from '@moonshot/design-system/stepper';
import { Text } from '@moonshot/design-system/typography';
import { Calendar, ChevronDown, Copy, Pencil, Repeat } from '@moonshot/design-system/icons';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { WeekStrip } from '@moonshot/design-system/week-strip';
import { Fragment } from 'react';
import { ShareProgramDialog } from './ShareProgramDialog';
import { LastNumbersDialog } from '@/frontend/components/LastNumbersDialog';

/** Starting a program: when, from which block, and, with another program running then, the week the two make. */
export function StartDialog({ v }: { v: PlannerVals }) {
  const s = v.programStart;
  if (!s) return null;
  return (
    <Dialog
      open={s.open}
      onClose={s.cancel}
      title={s.title}
      variant="sheet"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={s.cancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={s.start} aria-disabled={!s.canStart || s.busy || undefined} aria-describedby={s.whyId || undefined}>
            {s.busy ? 'Starting…' : 'Start program'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        <TextField label="Starting" type="date" value={s.date} min={s.min} onChange={s.setDate} />
        {s.blocks ? (
          <div>
            <Label tone="slate" aria-hidden="true">
              Start at
            </Label>
            <SegmentedControl label="Start at" options={s.blocks} value={s.block} onChange={s.setBlock} fullWidth equalWidth wrap />
          </div>
        ) : null}
        {s.week ? (
          <div>
            <Text variant="micro" tone="slate" as="div" aria-hidden="true">
              Your week
            </Text>
            <WeekStrip
              days={s.week.map((d) => ({ letter: d.letter, label: d.label, flag: d.flag, icon: d.icons.length ? <>{d.icons.map((icon, i) => <Fragment key={i}>{icon}</Fragment>)}</> : undefined }))}
            />
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
              {s.weekNote}
            </Text>
          </div>
        ) : null}
        {s.clash ? (
          <div>
            <Text variant="body" weight="semibold" as="p" style={{ margin: '0 0 var(--space-2)' }}>
              {s.clash.title}
            </Text>
            <ChoiceGroup label={s.clash.title}>
              <ChoiceCard name="startDays" value="move" checked={s.clash.value === 'move'} onChange={s.clash.set} title={s.clash.moveTitle} description={s.clash.moveNote}>
                <div style={{ marginTop: 'var(--space-2)' }}>
                  <WeekdayToggles label="Its days" days={s.clash.days} onToggle={s.clash.toggleDay} />
                  {s.clash.daysNote ? (
                    <Text id="start-days-note" variant="body" tone={s.clash.daysNoteTone} as="p" role="status" style={{ margin: 'var(--space-2) 0 0' }}>
                      {s.clash.daysNote}
                    </Text>
                  ) : null}
                </div>
              </ChoiceCard>
              <ChoiceCard name="startDays" value="both" checked={s.clash.value === 'both'} onChange={s.clash.set} title={s.clash.bothTitle} description={s.clash.bothNote} />
            </ChoiceGroup>
          </div>
        ) : null}
        <Card pad="sm" variant="inset">
          <Text variant="body" weight="semibold" as="p" style={{ margin: 0 }}>
            {s.summary}
          </Text>
          {s.lands ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {s.lands}
            </Text>
          ) : null}
          {s.overlap ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
              {s.overlap}
            </Text>
          ) : null}
          {s.emptyNote ? (
            <Text id="start-empty-note" variant="body" tone="danger" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
              {s.emptyNote}
            </Text>
          ) : null}
        </Card>
      </div>
      {/* "Pick up where you left off?", over this one, once Start program is pressed. */}
      <LastNumbersDialog ask={s.ask} />
    </Dialog>
  );
}

/** Pushing what's left of a run back 1 to 4 weeks: how long, where from, this week and the week it lands in, and what moves. */
function PushDialog({ v }: { v: PlannerVals }) {
  const m = v.programPush;
  if (!m) return null;
  return (
    <Dialog
      open={m.open}
      onClose={m.cancel}
      title={m.title}
      variant="sheet"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={m.cancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={m.save} aria-disabled={!m.canSave || m.busy || undefined}>
            {m.busy ? 'Pushing back…' : m.saveLabel}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        <div>
          <Label tone="slate" aria-hidden="true">
            How long
          </Label>
          <Stepper
            value={m.weeks}
            onChange={m.setWeeksText}
            onLess={m.fewerWeeks}
            onMore={m.moreWeeks}
            label="How many weeks to push it back"
            lessLabel="One week less"
            moreLabel="One week more"
            unit={m.weeksUnit}
            inputMode="numeric"
          />
        </div>
        <ChoiceGroup label="Start from">
          {m.choices.map((c) => (
            <ChoiceCard key={c.value} name="pushFrom" value={c.value} checked={m.choice === c.value} onChange={m.setChoice} title={c.title} description={c.note} />
          ))}
        </ChoiceGroup>
        {m.strips.map((w) => (
          <div key={w.key}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
              <Text variant="micro" tone="slate" as="div">
                {w.label}
              </Text>
              <Text variant="micro" tone="slate" as="div">
                {w.range}
              </Text>
            </div>
            <WeekStrip
              days={w.days.map((d) => ({ letter: d.letter, label: d.label, flag: d.flag, icon: d.icons.length ? <>{d.icons.map((icon, i) => <Fragment key={i}>{icon}</Fragment>)}</> : undefined }))}
            />
          </div>
        ))}
        <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
          Ringed days have a workout moved there.
        </Text>
        <Card pad="sm" variant="inset">
          <Text variant="body" weight="semibold" as="p" style={{ margin: 0 }}>
            {m.summary}
          </Text>
          {m.detail ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {m.detail}
            </Text>
          ) : null}
          {m.shared ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
              {m.shared}
            </Text>
          ) : null}
        </Card>
      </div>
    </Dialog>
  );
}

function MoveDialog({ v }: { v: PlannerVals }) {
  const m = v.programMove;
  if (!m) return null;
  return (
    <Dialog
      open={m.open}
      onClose={m.cancel}
      title={m.title}
      variant="sheet"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={m.cancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={m.save} aria-disabled={!m.changed || m.busy || undefined}>
            {m.busy ? 'Moving…' : 'Move it'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        <TextField label="Starts" type="date" value={m.date} onChange={m.setDate} />
        <Card pad="sm" variant="inset">
          <Text variant="body" weight="semibold" as="p" style={{ margin: 0 }}>
            {m.summary}
          </Text>
          {m.lands ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {m.lands}
            </Text>
          ) : null}
          <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
            Its sessions still ahead move to match. Ones you’ve done, started or written about stay where they are.
          </Text>
        </Card>
      </div>
    </Dialog>
  );
}

export function ProgramScreen({ v }: { v: PlannerVals }) {
  const p = v.program;
  if (!p) return null;
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack}>
        <Button tone="secondary" size="sm" onClick={p.edit} disabled={p.busy} style={{ whiteSpace: 'nowrap' }}>
          {p.builtin ? <Copy color="var(--color-accent-deep)" size={16} /> : <Pencil color="var(--color-accent-deep)" size={16} />}
          {p.editLabel}
        </Button>
      </BackBar>
      <PageHeader level="inner" eyebrow={p.eyebrow} title={p.name} />
      <ChipGroup style={{ marginTop: 'var(--space-4)' }}>
        <Chip icon={<Calendar color="var(--color-muted)" size={15} />}>{p.chips[0]}</Chip>
        <Chip icon={<Repeat color="var(--color-muted)" size={15} />}>{p.chips[1]}</Chip>
        {p.equipment ? <Chip>{p.equipment}</Chip> : null}
      </ChipGroup>
      {p.notes ? (
        <Text variant="body" tone="slate" as="p" style={{ margin: 'var(--space-4) 0 0', maxWidth: 'var(--layout-form-max)', whiteSpace: 'pre-wrap' }}>
          {p.notes}
        </Text>
      ) : null}
      {p.progress ? (
        <div style={{ marginTop: 'var(--space-5)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <ProgressBar value={p.progress.pct} track="tint" label="Sessions done" valueText={p.progress.valueText} style={{ flex: 1 }} />
            <Text variant="figure" style={{ flex: 'none' }}>
              {p.progress.figure}
            </Text>
          </div>
          <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
            Sessions done
          </Text>
        </div>
      ) : null}
      {/* One run: its dates under the bar, with changing its start and pushing it back as links, rather than a card of its own. */}
      {p.runs.length === 1 ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 var(--space-1)', marginTop: p.progress ? '2px' : '18px' }}>
          <Text variant="body" tone="muted">
            {p.runs[0].label} · {p.runs[0].dates}
          </Text>
          <Button tone="secondary" variant="link" size="sm" onClick={p.runs[0].move} style={{ minHeight: '44px' }}>
            Change start
          </Button>
          {p.runs[0].push ? (
            <Button tone="secondary" variant="link" size="sm" onClick={p.runs[0].push} style={{ minHeight: '44px' }}>
              Push it back
            </Button>
          ) : null}
        </div>
      ) : null}
      {/* Not running, it can be started. Starting it again while it runs would double its sessions up; a run is ended
          from the foot of the page, in red, like deleting a workout in Edit. */}
      {!p.runs.length || p.share ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-5)' }}>
          {!p.runs.length ? (
            <Button tone="primary" size="lg" onClick={p.start} disabled={p.busy} style={{ flex: '1 1 200px' }}>
              <Calendar color="var(--color-surface)" size={17} />
              Start program
            </Button>
          ) : null}
          {p.share ? (
            <Button tone="secondary" size="lg" onClick={p.share} style={{ flex: '0 1 auto' }}>
              Share
            </Button>
          ) : null}
        </div>
      ) : null}
      {(p.runs.length > 1 ? p.runs : []).map((r) => (
        <Card key={r.key} pad="sm" style={{ marginTop: 'var(--space-3)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)' }}>
          <span style={{ flex: '1 1 200px', minWidth: 0 }}>
            <Text variant="body" weight="semibold" as="span" style={{ display: 'block' }}>
              {r.label}
            </Text>
            <Text variant="body" tone="muted" as="span" style={{ display: 'block' }}>
              {r.dates}
            </Text>
          </span>
          <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 var(--space-3)' }}>
            <Button tone="secondary" variant="link" size="sm" onClick={r.move} style={{ minHeight: '44px' }}>
              Change start
            </Button>
            {r.push ? (
              <Button tone="secondary" variant="link" size="sm" onClick={r.push} style={{ minHeight: '44px' }}>
                Push it back
              </Button>
            ) : null}
            {/* Two running at once: each is ended from its own card; with one, at the foot of the page. */}
            {p.runs.length > 1 ? (
              <Button tone="danger" variant="ghost" size="sm" onClick={r.end}>
                End program
              </Button>
            ) : null}
          </span>
        </Card>
      ))}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-5)' }}>
        {p.blocks.map((b) => (
          <Card key={b.key} pad="sm">
            <Pressable
              aria-expanded={b.open}
              onClick={b.toggle}
              style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', width: '100%', minHeight: '44px'}}
            >
              <span style={{ flex: 1, minWidth: 0 }}>
                <Text variant="subheading" as="span" style={{ display: 'block' }}>
                  {b.name}
                </Text>
                <Text variant="body" tone="muted" as="span" style={{ display: 'block' }}>
                  {b.range} · {b.summary}
                </Text>
              </span>
              <ChevronDown color="var(--color-muted)" size={16} style={{ transform: b.open ? 'rotate(180deg)' : undefined }} />
            </Pressable>
            {b.open ? (
              <>
                <WeekStrip days={b.strip.map((d) => ({ letter: d.letter, label: d.day + ': ' + d.label, icon: d.svg || undefined }))} style={{ marginTop: 'var(--space-3)' }} />
                {b.empty ? (
                  <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-3) 0 0' }}>
                    No workouts in this block yet.
                  </Text>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', marginTop: 'var(--space-3)' }}>
                    {(b.weekList || [null]).map((wk) => (
                      <Fragment key={wk ? wk.key : 0}>
                        {wk ? (
                          <Text variant="micro" tone="slate" as="div" style={{ marginTop: wk.key > 1 ? 'var(--space-3)' : 0 }}>
                            {wk.label}
                          </Text>
                        ) : null}
                        {b.workouts
                          .filter((w) => !wk || wk.ids.includes(w.key))
                          .map((w) => (
                            <ListRow key={w.key} variant="plain" icon={w.svg} title={w.name} meta={w.days + ' · ' + w.meta} onClick={w.open} />
                          ))}
                      </Fragment>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </Card>
        ))}
      </div>
      {p.runs.length === 1 ? (
        <div style={{ marginTop: 'var(--space-6)' }}>
          <Button tone="danger" variant="ghost" size="md" fullWidth onClick={p.runs[0].end}>
            End program
          </Button>
        </div>
      ) : null}
      <StartDialog v={v} />
      <MoveDialog v={v} />
      <PushDialog v={v} />
      {v.programShare ? <ShareProgramDialog s={v.programShare} /> : null}
    </div>
  );
}
