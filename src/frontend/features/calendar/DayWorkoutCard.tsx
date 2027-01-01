import type { ReactNode } from 'react';
import { DisclosureChevron } from '@moonshot/design-system/disclosure';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { IconTile } from '@moonshot/design-system/icon-tile';
import { ChevronRight, Dumbbell, DumbbellSmall } from '@moonshot/design-system/icons';
import { WorkoutIcon } from '@/frontend/shared/icons';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { Text } from '@moonshot/design-system/typography';
import { StatRow } from '@moonshot/design-system/stat';
import { t } from '@/frontend/features/planner/viewHelpers';
import { SessionTags } from '@/frontend/components/SessionTags';
import { Chip } from '@moonshot/design-system/chip';
import { dayStatusWord, dropDone } from '@/frontend/components/workoutRow';

/** A session on the Day view: its exercises or ride, progress, and what to do next. Only one on the day is open at a
 * time; the others are folded to a row, which opens it. `extra` goes inside it, above its button (Move up, which
 * changes this workout). */
export function DayWorkoutCard({ card, headingAs = 'h2', extra }: { card: any; headingAs?: 'h2' | 'h3'; extra?: ReactNode }) {
  if (!card?.isOpen) return <FoldedCard card={card} headingAs={headingAs} extra={extra} />;
  return (
    <Card pad="lg" className="day-card" data-day-card={card?.key}>
        <div
          style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}
        >
          <IconTile size="sm" compact>{card?.icoSvg}</IconTile>
          {/* Takes the rest of the row, so a long name wraps beside the icon rather than dropping below it. */}
          <div style={{ minWidth: '0', flex: '1 1 0' }}>
            <SessionTags program={card?.programName} type={card?.typeLabel} />
            <Text variant="heading" as={headingAs} style={{ margin: '0' }}>
              <Pressable
                onClick={card?.open}
                hit
                data-day-name
                style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', margin: 'calc(-1 * var(--space-1)) calc(-1 * var(--space-2))', padding: 'var(--space-1) var(--space-2)', minHeight: '36px', borderRadius: 'var(--radius-sm)' }}
              >
                {t(card?.name)}
                <ChevronRight color="var(--color-muted)" size={17} />
              </Pressable>
            </Text>
            {/* Under way, its status and time in pink, with a dot that pulses while the clock runs. */}
            <Text
              variant="strong"
              as="p"
              tone={card?.live && card.live !== 'paused' ? 'accent' : 'muted'}
              style={{ margin: 'var(--space-1) 0 0', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}
            >
              {card?.live ? <span aria-hidden="true" className={card.live === 'paused' ? undefined : 'live-dot'} style={{ width: '8px', height: '8px', flex: 'none', borderRadius: 'var(--radius-full)', background: card.live === 'paused' ? 'var(--color-muted)' : 'var(--color-accent)' }} /> : null}
              {card?.openMeta || card?.meta}
            </Text>
          </div>
        </div>
        {card?.showProg ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              marginTop: 'var(--space-5)',
            }}
          >
            <ProgressBar value={card?.progPct ?? 0} track="tint" style={{ flex: '1' }} />
            <Text variant="figure" tone="ink" style={{ flex: 'none' }}>
              {card?.progLabel}
            </Text>
          </div>
        ) : null}
        {card?.ridePlan ? (
          <Text variant="strong" as="p" tone="ink" weight="semibold" style={{ margin: 'var(--space-4) 0 0' }}>
            {card.ridePlan}
          </Text>
        ) : null}
        {card?.rideStats?.length ? (
          <StatRow stats={card?.rideStats ?? []} style={{ marginTop: 'var(--space-5)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--color-line)' }} />
        ) : null}
        {card?.isLift ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-1)',
              marginTop: 'var(--space-4)',
            }}
          >
            {(card?.preview ?? []).map((x, i) => (
              <div key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 'var(--space-3)',
                  padding: 'var(--space-2) 0',
                  borderBottom: '1px solid var(--color-line)',
                }}
              >
                {/* The icon sits by the name's line; the details go under the name, so they never break mid-figure. */}
                <span aria-hidden="true" style={{ flex: 'none', width: '20px', height: '24px', display: 'grid', placeItems: 'center' }}>
                  {x?.isH ? <Dumbbell color="var(--color-accent)" size={20} /> : null}
                  {x?.isV ? <Dumbbell color="var(--color-accent)" size={17} style={{ transform: 'rotate(90deg)' }} /> : null}
                  {x?.isD ? <DumbbellSmall color="var(--color-accent)" size={20} /> : null}
                  {x?.otherIcon ? <WorkoutIcon name={x.otherIcon} color="var(--color-accent)" size={20} /> : null}
                </span>
                <span style={{ flex: '1', minWidth: '0' }}>
                  <Text
                    variant="strong"
                    weight="semibold"
                    tone={x?.exDone ? 'muted' : 'ink'}
                    style={{ display: 'block', textDecoration: x?.exDone ? 'line-through' : undefined }}
                  >
                    {x?.exName}
                  </Text>
                  <Text variant="body" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                    {x?.exDetail}
                    {x?.exBest ? (
                      <span style={{ color: 'var(--color-accent-deep)', fontWeight: 'var(--font-weight-semibold)', whiteSpace: 'nowrap' }}>
                        {' · '}
                        <span aria-hidden="true">✦ </span>
                        {x?.exBest}
                      </span>
                    ) : null}
                  </Text>
                  {x?.setNow ? (
                    <Text variant="small" tone="accent" weight="semibold" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                      {x.setNow}
                    </Text>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        ) : null}
        {card?.hasMore ? (
          <Button
            tone="neutral"
            variant="link"
            size="sm"
            aria-expanded={!!card?.moreOpen}
            onClick={card?.toggleMore}
            // On a line of its own, so it keeps the row height of the buttons below it.
            style={{ marginTop: 'var(--space-3)', minHeight: '44px' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
              {t(card?.moreLabel)}
              <DisclosureChevron open={!!card?.moreOpen} />
            </span>
          </Button>
        ) : null}
        {extra}
        {card?.ctaTwoButtons ? (
          // Carrying on is the one big button; starting over (which wipes the clock and ticks) is a quiet link under it.
          <>
            <Button tone="primary" size="lg" fullWidth onClick={card?.continue} style={{ marginTop: 'var(--space-5)' }}>
              {card?.continueLabel}
            </Button>
            <Button tone="neutral" variant="link" size="sm" onClick={card?.restart} style={{ display: 'flex', margin: 'var(--space-2) auto 0', minHeight: '44px' }}>
              {card?.restartLabel}
            </Button>
          </>
        ) : (
          <Button
            tone="primary"
            size="lg"
            fullWidth
            onClick={card?.cta}
            style={{ marginTop: 'var(--space-5)' }}
          >
            {card?.ctaLabel}
          </Button>
        )}
        {card?.doToday ? (
          <Button tone="secondary" size="sm" fullWidth onClick={card.doToday} style={{ marginTop: 'var(--space-2)' }}>
            Do it today instead
          </Button>
        ) : null}
      </Card>
  );
}

/** A session folded to a row, drawn as every workout row is (spellbook rule 1a): its icon at the top, its kind, name
 * and line, and how it stands in words (calendar rule 4). The whole row opens it. Its name says everything the row
 * shows. */
function FoldedCard({ card, headingAs, extra }: { card: any; headingAs: 'h2' | 'h3'; extra?: ReactNode }) {
  // A heading round the row, so the session is found by heading like the open one; it reads as the button does.
  const H = headingAs;
  return (
    <Card pad="none">
      <H style={{ margin: 0, font: 'inherit' }}>
      <Pressable
        onClick={card?.expand}
        aria-expanded={false}
        aria-label={[card?.expandLabel, card?.programName, card?.typeLabel, dayStatusWord(card?.dot, card?.past).toLowerCase() || 'planned', card?.meta].filter(Boolean).join(', ')}
        style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', width: '100%', padding: 'var(--space-3) var(--space-4)', borderRadius: 'inherit' }}
      >
        <IconTile as="span" size="xs" variant="flat">{card?.icoSvg}</IconTile>
        <span style={{ flex: '1', minWidth: '0' }}>
          <SessionTags program={card?.programName} type={card?.typeLabel} />
          <Text variant="subheading" as="span" style={{ display: 'block' }}>
            {t(card?.name)}
          </Text>
          <Text variant="body" as="span" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
            {dayStatusWord(card?.dot, card?.past) === 'Done' ? dropDone(card?.meta) : card?.meta}
          </Text>
        </span>
        {dayStatusWord(card?.dot, card?.past) ? (
          <Chip tone={card?.dot === 'done' ? 'soft' : 'neutral'} size="xs" style={{ flex: 'none' }}>
            {dayStatusWord(card?.dot, card?.past)}
          </Chip>
        ) : null}
      </Pressable>
      </H>
      {extra ? <div style={{ padding: '0 var(--space-5) var(--space-4)', marginTop: 'calc(-1 * var(--space-4))' }}>{extra}</div> : null}
    </Card>
  );
}
