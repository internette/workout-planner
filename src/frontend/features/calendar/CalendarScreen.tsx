// The calendar: the Day, Week and Month views and the month picker.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import type { CSSProperties } from 'react';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { Card } from '@moonshot/design-system/card';
import { EmptyState } from '@moonshot/design-system/empty-state';
import { SUMMON_ON, SummonPlan } from '@/frontend/features/summon/SummonPlan';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { SegmentedControl } from '@moonshot/design-system/segmented-control';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Check, ChevronLeft, ChevronRight, Gem, Moon, Plus, Sparkle, SparkleField } from '@moonshot/design-system/icons';
import { vars } from '@moonshot/design-system/colors';
import { ListRow } from '@moonshot/design-system/list-row';
import { StatusDot } from '@moonshot/design-system/status-dot';
import { STATUS_NAMES } from '@/frontend/components/statusNames';
import { StepButton } from '@/frontend/components/StepButton';
import { DayWorkoutCard } from '@/frontend/features/calendar/DayWorkoutCard';
import { MonthGrid } from '@/frontend/features/calendar/MonthGrid';
import { MonthPicker } from '@/frontend/features/calendar/MonthPicker';
import { QuestCard } from '@/frontend/features/calendar/QuestCard';
import { MoveUpInline, hasMoveUp, useMoveUpDay } from '@/frontend/features/progress/MoveUpCard';
import { RestartDialog } from '@/frontend/features/calendar/RestartDialog';
import { WeekPushDialog } from '@/frontend/features/calendar/WeekPushDialog';
import { WeekRow } from '@/frontend/features/calendar/WeekRow';
import { KindTag, kindOf } from '@/frontend/components/KindTag';
import { BossCard } from '@/frontend/features/boss/BossCard';
import { TodayCharmCard } from '@/frontend/features/moonwalk/TodayCharmCard';

/** The day's cards in groups: each program's together, in the order they come, then the ones on their own. */
function groupByProgram(cards: any[]) {
  const groups: { program: string; place: string; open: (() => void) | null; cards: any[] }[] = [];
  cards.forEach((c) => {
    const g = groups.find((x) => x.program === (c?.programName || ''));
    if (g) g.cards.push(c);
    else groups.push({ program: c?.programName || '', place: c?.programPlace || '', open: c?.programOpen || null, cards: [c] });
  });
  return [...groups.filter((g) => g.program), ...groups.filter((g) => !g.program)];
}

/** Today only, not on a brand-new account: the streak row, or "Your week in review" on Saturday and Sunday. */
const weekRowShown = (v: PlannerVals) => !!(v.showDay && !v.awayFromToday && !v.firstRun && v.calendarWeekRow);

/** The streak row (or Your week in review). Opens Progress. */
function WeekReviewRow({ v, plain, style }: { v: PlannerVals; plain?: boolean; style?: CSSProperties }) {
  const r = v.calendarWeekRow;
  if (!r) return null;
  return <ListRow variant={plain ? 'plain' : 'card'} eyebrow={r.eyebrow} title={r.title} meta={r.meta} icon={<Gem size={18} />} onClick={v.goSummary} style={style} />;
}

/** The foot of the day's card: today's charm, then the streak row, each under a line. */
function DayLines({ v }: { v: PlannerVals }) {
  return (
    <>
      <TodayCharmCard v={v} place="inline" />
      {weekRowShown(v) ? (
        <div style={{ marginTop: 'var(--space-2)', borderTop: '1px solid var(--color-line)' }}>
          <WeekReviewRow v={v} plain />
        </div>
      ) : null}
    </>
  );
}

/** The day's workouts, each program's under its name, then Add workout. Move up sits inside the workout it changes. */
function DayWorkouts({ v }: { v: PlannerVals }) {
  const cards = v.dayCards ?? [];
  const day = useMoveUpDay(v, cards.map((c) => String(c.key)));
  return (
    <div style={{ marginTop: 'var(--space-4)' }}>
      {/* A program's sessions sit together under its name, with where the day falls in it; one-offs come after. */}
      {groupByProgram(cards).map((g, gi) => (
        <section key={g.program || 'own'} aria-label={g.program || undefined} style={{ marginTop: gi ? 'var(--space-5)' : 0 }}>
          {/* The program's name opens the program. */}
          {g.program && g.open ? (
            <Pressable onClick={g.open} aria-label={'Open ' + g.program} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', width: '100%', minHeight: '44px', textAlign: 'left' }}>
              <SectionLabel list label={g.program} note={g.place} as="span" style={{ flex: '1 1 auto', minWidth: 0 }} />
              <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={16} />
            </Pressable>
          ) : g.program ? (
            <SectionLabel list label={g.program} note={g.place} />
          ) : null}
          {g.cards.map((c, i) => (
            <div key={c?.key} style={{ marginTop: i ? 'var(--space-3)' : '0' }}>
              <DayWorkoutCard card={g.program ? { ...c, programName: '' } : c} headingAs={g.program ? 'h3' : 'h2'} extra={hasMoveUp(v, day, String(c?.key)) ? <MoveUpInline v={v} day={day} entryId={String(c?.key)} /> : null} />
            </div>
          ))}
        </section>
      ))}
      <aside style={{ display: 'flex', marginTop: 'var(--space-4)' }}>
        <Button variant="dashed" size="md" onClick={v.goNewWorkout} style={{ flex: '1' }}>
          <Plus color="var(--color-accent-deep)" size={17} />
          Add workout
        </Button>
      </aside>
    </div>
  );
}

export function CalendarScreen({ v }: { v: PlannerVals }) {
  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-3)',
        }}
      >
        {/* Takes the room left on the row, so Today stays on it beside a long month name on a narrow phone. */}
        <span style={{ display: 'flex', alignItems: 'center', flex: '1 1 0', minWidth: 0 }}>
          <MonthPicker v={v} />
        </span>
        {/* On the right: at the end of the first row on a phone (the view switch wraps below), beside the view
            switch on a wider screen. */}
        {v.awayFromToday ? (
          <Button tone="secondary" variant="ghost" size="xs" onClick={v.goToday} style={{ marginLeft: 'auto' }}>
            Today
          </Button>
        ) : null}
        <SegmentedControl
          label="Calendar view"
          semantics="tabs"
          equalWidth
          options={[
            { value: 'Day', label: 'Day' },
            { value: 'Week', label: 'Week' },
            { value: 'Month', label: 'Month' },
          ]}
          value={v.calendarView}
          onChange={v.setCalendarView}
          panelId="calendar-view"
          style={v.segLayout}
        />
      </div>
      {SUMMON_ON ? <SummonPlan onAdd={v.addPlanDraft} adding={!!v.addingPlan} /> : null}
      <div role="tabpanel" id="calendar-view" aria-labelledby={'calendar-view-' + v.calendarView}>
      {v.showDay ? (
        <>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 'var(--space-2)',
              marginTop: 'var(--space-5)',
            }}
          >
            {/* The date is part of the heading, so "Wednesday" says which one. */}
            <Text variant="title" as="h1" style={{ margin: '0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)' }}>
              {v.dayName}
              <Text variant="strong" tone="muted" as="span">
                {v.shortDate}
              </Text>
            </Text>
          </div>
          {/* No wider than a form: on a wide screen the days stay close to each other and to their arrows. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', marginTop: 'var(--space-5)', maxWidth: 'var(--layout-form-max)' }}>
            <StepButton dir="prev" unit="week" onClick={v.prevWeek} />
            <div style={{ flex: '1', display: 'flex' }}>
              {(v.days ?? []).map((d, i) => (
                <Pressable
                  key={i}
                  onClick={d?.pick}
                  aria-label={d?.aria}
                  aria-current={d?.isToday}
                  aria-pressed={!!d?.selected}
                  style={{
                    position: 'relative',
                    flex: 1,
                    minWidth: 0,
                    padding: 'var(--space-2) var(--space-1) var(--space-2)',
                    borderRadius: 'var(--radius-md)',
                    background: d?.selected ? 'var(--color-accent)' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 'var(--space-1)',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-semibold)', color: d?.selected ? 'var(--color-surface)' : 'var(--color-muted)' }}>
                    {d?.letter}
                  </span>
                  {/* A week across two months says the new one once, above its 1st. */}
                  {d?.showMon ? (
                    <span style={{ position: 'absolute', left: 0, right: 0, top: '-14px', textAlign: 'center', fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-bold)', letterSpacing: 'var(--tracking-loose)', color: 'var(--color-accent-deep)' }}>
                      {d?.mon}
                    </span>
                  ) : null}
                  {/* Another month's dates are dimmer than this month's, but still readable (muted meets 4.5:1). */}
                  <span
                    style={{
                      fontFamily: 'var(--font-heading)',
                      fontSize: 'var(--text-lg)',
                      fontWeight: d?.selected ? 'var(--font-weight-bold)' : 'var(--font-weight-semibold)',
                      color: d?.selected ? 'var(--color-surface)' : d?.inMonth ? 'var(--color-ink)' : 'var(--color-muted)',
                    }}
                  >
                    {d?.num}
                  </span>
                  <StatusDot status={d?.dot} selected={!!d?.selected} />
                </Pressable>
              ))}
            </div>
            <StepButton dir="next" unit="week" onClick={v.nextWeek} />
          </div>
          {v.weekKey?.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1) var(--space-3)', marginTop: 'var(--space-2)', paddingLeft: 'var(--space-3)' }}>
              {v.weekKey.map(([status, name]) => (
                <Text key={status} variant="small" tone="muted" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <StatusDot status={status} />
                  {name}
                </Text>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
      {/* One card for the day (4A of the Dec 19 review): the boss while a fight is on (today only), else the day's
          quest, with today's charm and the streak row (or Your week in review) at its foot. Without either card, those
          lines stand on their own. The Streak Ward question keeps a card of its own. */}
      {v.bossOnDay ? (
        <BossCard v={v}>
          <DayLines v={v} />
        </BossCard>
      ) : v.showQuest ? (
        <QuestCard v={v}>
          <DayLines v={v} />
        </QuestCard>
      ) : (
        <>
          {weekRowShown(v) ? <WeekReviewRow v={v} style={{ marginTop: 'var(--space-4)' }} /> : null}
          <TodayCharmCard v={v} />
        </>
      )}
      {v.bossOnDay || v.showQuest ? <TodayCharmCard v={v} place="ward" /> : null}
      <RestartDialog v={v} />
      <WeekPushDialog v={v} />
      {v.hasWorkout ? (
        <DayWorkouts v={v} />
      ) : null}
      {v.firstRun ? (
        <EmptyState
          style={{ marginTop: 'calc(2 * var(--space-6))' }}
          medallion="gem"
          icon={<Gem size={40} />}
          title="The call is coming"
          description="Put your first lift or ride on the calendar, or start a ready-made program. That day gets a quest, and every exercise you finish starts your climb from First spark."
          actions={
            <>
              <Button tone="primary" size="lg" glow onClick={v.goNewWorkout}>
                <Plus color="var(--color-surface)" size={16} />
                Plan your first workout
              </Button>
              <Button tone="secondary" size="md" onClick={v.goPrograms}>
                Start a program
              </Button>
            </>
          }
        />
      ) : null}
      {v.isRest ? (
        <EmptyState
          style={{ marginTop: 'calc(2 * var(--space-7))' }}
          icon={
            <>
              <Moon color="var(--color-periwinkle)" size={40} />
              <span style={{ position: 'absolute', top: '21px', right: '20px', display: 'flex' }}>
                <Sparkle size={9.5} outline color={vars.gold} strokeWidth={2.2} />
              </span>
            </>
          }
          title="The city is quiet"
          description={
            <>
              No quest {v.restDayPhrase}. Rest is how the power comes back — or add a workout if you&apos;re
              feeling it.
            </>
          }
          actions={
            <Button tone="primary" size="lg" glow onClick={v.goNewWorkout}>
              <Plus color="var(--color-surface)" size={16} />
              Add workout
            </Button>
          }
          decoration={
            <span style={{ position: 'absolute', left: '14%', bottom: '120px', animation: 'twinkle 4s ease-in-out infinite' }}>
              <Sparkle size={13} color={vars.periwinkle} glow={5} />
            </span>
          }
        />
      ) : null}
      {v.showWeek ? (
        <div style={{ marginTop: 'var(--space-5)' }}>
          {/* On a narrow phone, Save as program drops to the line under the week rather than past the edge. */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-1)' }}>
            <StepButton dir="prev" unit="week" onClick={v.prevWeek} />
            <Text variant="subheading" as="h1" style={{ flex: 'none', whiteSpace: 'nowrap', margin: 0 }}>
              {v.weekLabel}
            </Text>
            <StepButton dir="next" unit="week" onClick={v.nextWeek} />
            {v.pushWeek || (v.hasRows && v.saveWeek) ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 'var(--space-1)', marginLeft: 'auto' }}>
                {v.pushWeek ? (
                  <Button tone="secondary" variant="link" size="sm" onClick={v.pushWeek} style={{ minHeight: '44px', whiteSpace: 'nowrap' }}>
                    Push this week back
                  </Button>
                ) : null}
                {v.hasRows && v.saveWeek ? (
                  <Button tone="secondary" size="sm" onClick={v.saveWeek} disabled={v.savingWeek} style={{ whiteSpace: 'nowrap' }}>
                    Save as program
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
          {v.weekRowsKey?.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1) var(--space-3)', marginTop: 'var(--space-3)' }}>
              {v.weekRowsKey.map(([status, name]) => (
                <Text key={status} variant="small" tone="muted" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <StatusDot status={status} />
                  {name}
                </Text>
              ))}
            </div>
          ) : null}
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-7)', paddingBottom: v.hasRows ? 'var(--space-2)' : 0 }}
          >
            {(v.weekRows ?? []).map((w, i) => (
              <WeekRow key={i} row={w} />
            ))}
          </div>
          {v.weekAllDone ? (
            <div
              style={{
                position: 'relative',
                marginTop: 'var(--space-4)',
                padding: 'var(--space-6) var(--space-6)',
                borderRadius: 'var(--radius-lg)',
                background:
                  'var(--gradient-gem-tint)',
                textAlign: 'center',
                overflow: 'hidden',
              }}
            >
              <SparkleField />
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  margin: '0 auto',
                  borderRadius: 'var(--radius-full)',
                  background:
                    'var(--gradient-gem)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Check color="var(--color-surface)" strokeWidth={2.6} size={26} />
              </div>
              <Text variant="heading" as="h2" style={{ margin: 'var(--space-4) 0 0' }}>
                Week sealed
              </Text>
              <Text
                variant="body"
                as="p"
                tone="slate"
                style={{ margin: 'var(--space-2) auto 0', maxWidth: '320px', textWrap: 'pretty' }}
              >
                {v.weekDoneNote}
              </Text>
              {v.sealedIsThisWeek ? (
                <Button tone="secondary" size="md" onClick={v.goSummary} style={{ marginTop: 'var(--space-4)' }}>
                  See your week
                </Button>
              ) : null}
            </div>
          ) : null}
          {v.noRows ? (
            <EmptyState
              size="md"
              panel
              style={{ margin: 'var(--space-7) 0 0' }}
              icon={<Gem size={32} />}
              title="Nothing planned this week yet"
              description={v.emptyWeekNote}
              actions={
                <Button
                  tone="primary"
                  size="lg"
                  onClick={v.goNewWorkout}
                >
                  <Plus color="var(--color-surface)" size={16} />
                  {'Add workout on ' + v.dayName.slice(0, 3) + ' ' + v.shortDate.split(' ')[1]}
                </Button>
              }
              decoration={
                <SparkleField />
              }
            />
          ) : null}
        </div>
      ) : null}
      {v.showMonth ? (
        <>
          <h1 className="sr-only">{v.monthName}</h1>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <Button tone="neutral" variant="ghost" size="sm" onClick={v.prevMonth} aria-label={'Previous month, ' + v.prevMonthName}>
              <ChevronLeft color="var(--color-muted)" size={16} />
              {v.prevMonthShort}
            </Button>
            <Button tone="neutral" variant="ghost" size="sm" onClick={v.nextMonth} aria-label={'Next month, ' + v.nextMonthName}>
              {v.nextMonthShort}
              <ChevronRight color="var(--color-muted)" size={16} />
            </Button>
          </div>
          <div style={{ marginTop: 'var(--space-3)' }}>
            <MonthGrid v={v} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1) var(--space-3)', marginTop: 'var(--space-4)' }}>
              {/* Shielded only shows in the key when a day in this month has one. */}
              {STATUS_NAMES.filter(([status]) => status !== 'shielded' || v.monthCells.some((c) => c.dot === 'shielded')).map(([status, name]) => (
                <Text key={status} variant="small" tone="muted" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <StatusDot status={status} />
                  {name}
                </Text>
              ))}
            </div>
            {/* The month in two numbers, under its grid: the grid comes straight after the month's arrows. */}
            <Card
              pad="none"
              style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-4)', marginTop: 'var(--space-4)', padding: 'var(--space-3) var(--space-4)' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span
                  style={{
                    width: '20px',
                    height: '20px',
                    flex: 'none',
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--gradient-gem)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Check color="var(--color-surface)" strokeWidth={2.6} size={12} />
                </span>
                <Text variant="subheading">{v.shownMonthDone}</Text>
                <Text variant="small" tone="muted">
                  {v.shownMonthDoneUnit}
                </Text>
              </span>
            </Card>
            {v.monthEmpty ? (
              <EmptyState
                size="md"
                panel
                style={{ margin: 'var(--space-7) 0 0' }}
                icon={<Gem size={32} />}
                title={'Nothing on the calendar in ' + v.monthName}
                description="Put a workout on a day and that day gets a quest. The editor lets you pick any day."
                actions={
                  <Button tone="primary" size="lg" onClick={v.goNewWorkout}>
                    <Plus color="var(--color-surface)" size={16} />
                    {'Add workout on ' + v.dayName.slice(0, 3) + ' ' + v.shortDate.split(' ')[1]}
                  </Button>
                }
                decoration={<SparkleField />}
              />
            ) : null}
            {v.hasToday ? (
              <div style={{ marginTop: 'var(--space-7)' }}>
                <Text variant="micro" as="h2" tone="muted" style={{ margin: 0 }}>
                  {v.todayLabel}
                </Text>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                  {(v.todayCards ?? []).map((c, i) => (
                    <ListRow key={i} title={c?.name} meta={c?.meta} eyebrow={<KindTag kind={kindOf(c)} />} onClick={c?.open} aria-label={c?.aria} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
      </div>
    </div>
  );
}
