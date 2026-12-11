// One exercise in the Spellbook: its sets, areas, equipment and the workouts that use it.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import { DeleteSection } from '@moonshot/design-system/form-actions';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { Card } from '@moonshot/design-system/card';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { Chip, ChipGroup } from '@moonshot/design-system/chip';
import { Button } from '@moonshot/design-system/buttons';
import { ChevronRight, Copy, Pencil, Plus } from '@moonshot/design-system/icons';
import { BackBar } from '@/frontend/components/BackBar';
import { StatRow } from '@moonshot/design-system/stat';
import { PageTitle } from '@/frontend/components/PageTitle';
import { isTimed } from '@/frontend/shared/helpers';

export function ExerciseScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack}>
        {v.exercise.builtin ? (
          <Button tone="secondary" size="sm" onClick={v.exercise.copy} style={{ whiteSpace: 'nowrap' }}>
            <Copy color="var(--color-accent-deep)" size={16} />
            Copy
          </Button>
        ) : (
          <Button tone="secondary" size="sm" onClick={v.exercise.edit} style={{ whiteSpace: 'nowrap' }}>
            <Pencil color="var(--color-accent-deep)" size={16} />
            Edit
          </Button>
        )}
        <Button tone="primary" size="sm" onClick={v.exercise.add} style={{ whiteSpace: 'nowrap' }}>
          <Plus color="var(--color-surface)" size={16} />
          Add
        </Button>
      </BackBar>
      <PageTitle icon={v.exercise.svg} eyebrow={v.exercise.builtin ? 'Built-in exercise' : 'Exercise'} title={v.exercise.name} />
      {v.exercise.history ? <HistoryCard h={v.exercise.history} /> : null}
      <Card style={{ marginTop: 'var(--space-5)' }}>
        <StatRow
          size="lg"
          stats={[
            { label: isTimed(v.exercise.sets) ? 'SETS × TIME' : 'SETS × REPS', value: v.exercise.sets },
            // A band on its own has a level and no weight; a band with other equipment has both.
            ...(v.exercise.band && v.exercise.weight === '—' ? [] : [{ label: 'Weight', value: v.exercise.weight }]),
            ...(v.exercise.band ? [{ label: 'Band', value: v.exercise.band.replace(/ band$/, '') }] : []),
            { label: 'Rest', value: v.exercise.rest },
          ]}
        />
        {(v.exercise.areas ?? []).length ? (
          <ChipGroup style={{ marginTop: 'var(--space-5)' }}>
            {(v.exercise.areas ?? []).map((a, i) => (
              <Chip key={i}>{a}</Chip>
            ))}
          </ChipGroup>
        ) : null}
        {v.exercise.equipment ? (
          <>
            <SectionLabel label="Equipment" style={{ margin: 'var(--space-4) 0 var(--space-2)' }} />
            <ChipGroup>
              {v.exercise.equipment.map((a, i) => (
                <Chip key={i}>{a}</Chip>
              ))}
            </ChipGroup>
          </>
        ) : null}
      </Card>
      {v.exercise.builtin ? (
        <Text variant="body" as="p" tone="muted" style={{ margin: 'var(--space-5) 0 0' }}>
          Built-in exercises can&apos;t be changed. Add it to any workout as it is, or copy it to make
          your own version to edit.
        </Text>
      ) : (
        <>
          <SectionLabel label="Used in" style={{ margin: 'var(--space-6) 0 var(--space-3)' }} />
          {(v.exercise.usedIn ?? []).length ? (
            <ChipGroup>
              {(v.exercise.usedIn ?? []).map((w, i) => (
                <Chip key={i} onClick={w?.open} trailing={<ChevronRight color="var(--color-muted)" strokeWidth={2.2} size={14} />}>
                  {w?.name}
                </Chip>
              ))}
            </ChipGroup>
          ) : (
            <Text variant="body" as="p" tone="muted" style={{ margin: '0' }}>
              Not part of a saved workout yet.
            </Text>
          )}
          {v.exercise.usedInNote ? (
            <Text variant="body" as="p" tone="muted" style={{ margin: 'var(--space-3) 0 0' }}>
              {v.exercise.usedInNote}
            </Text>
          ) : null}
        </>
      )}
      {v.exercise.canDelete ? (
        <DeleteSection label="Delete exercise" onClick={v.exercise.remove} />
      ) : null}
    </div>
  );
}

type History = NonNullable<PlannerVals['exercise']['history']>;

/** What was lifted on this exercise: a small line of the heaviest set each session, then the latest sessions' sets. */
function HistoryCard({ h }: { h: History }) {
  const pts = h.points;
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const y = (p: number) => (hi === lo ? 28 : 50 - ((p - lo) / (hi - lo)) * 44);
  const x = (i: number) => (pts.length === 1 ? 50 : 2 + (i / (pts.length - 1)) * 96);
  return (
    <Card style={{ marginTop: 'var(--space-5)' }}>
      <SectionLabel label="History" aside={h.best} />
      {pts.length > 1 ? (
        // The line, with its highest and lowest weight beside it, so it reads as pounds and not just a shape.
        <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
          <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '56px', textAlign: 'right' }}>
            <Text variant="small" tone="muted" style={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
              {hi} lb
            </Text>
            {hi !== lo ? (
              <Text variant="small" tone="muted" style={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
                {lo} lb
              </Text>
            ) : null}
          </div>
        <svg
          viewBox="0 0 100 56"
          preserveAspectRatio="none"
          role="img"
          aria-label={'Heaviest set each session, from ' + pts[0] + ' to ' + pts[pts.length - 1] + ' lb'}
          style={{ display: 'block', width: '100%', height: '56px' }}
        >
          <polyline
            points={pts.map((p, i) => x(i) + ',' + y(p)).join(' ')}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        </div>
      ) : null}
      <div style={{ marginTop: 'var(--space-2)' }}>
        {h.rows.map((r, i) => (
          <div
            key={i}
            style={{ display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', gap: 'var(--space-2)', padding: 'var(--space-2) 0', borderTop: i ? '1px solid var(--color-line)' : undefined }}
          >
            <Text variant="body" weight="semibold" tone="slate">
              {r.when}
            </Text>
            <Text variant="body" tone="ink" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {r.line}
              {r.best ? (
                <Text variant="body" weight="semibold" as="span" style={{ color: 'var(--color-accent-deep)' }}>
                  {' · best'}
                </Text>
              ) : null}
            </Text>
          </div>
        ))}
      </div>
      {h.more ? (
        <Button tone="secondary" variant="ghost" size="sm" onClick={h.more.toggle} style={{ marginLeft: 'calc(-1 * var(--space-3))' }}>
          {h.more.label}
        </Button>
      ) : null}
    </Card>
  );
}
