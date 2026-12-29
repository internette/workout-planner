import { useEffect, useRef } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { CharmGlyph } from './CharmGlyph';

/** Today's charm on the day view: one compact row (the charm in use, or the recommended one, preselected), so the
 * first workout starts high on a phone. Only the Streak Ward question gets a full card. One a day.
 * `place`: `card` draws either form on its own; `inline` draws only the row, without a card, for the foot of the
 * quest or boss card; `ward` draws only the Streak Ward card. */
export function TodayCharmCard({ v, place = 'card' }: { v: PlannerVals; place?: 'card' | 'inline' | 'ward' }) {
  if (!v.tcShow) return null;
  const rec = v.tcRec;
  const ward = v.tcWard;
  // A Streak Ward question keeps the full card: it is a one-time choice with a midnight deadline.
  if (!ward) return place === 'ward' ? null : <TodayCharmRow v={v} inline={place === 'inline'} />;
  if (place === 'inline') return null;
  return (
    <Card as="section" aria-label="Today’s charm" style={{ marginTop: 'var(--space-4)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
        <Text variant="subheading" as="h2" tone="ink" style={{ margin: 0 }}>
          {ward ? 'Save your ' + ward.streak + '-day streak?' : 'Today’s charm'}
        </Text>
        <Text variant="small" tone="muted">
          1 a day
        </Text>
      </div>
      {rec ? (
        <>
          {ward ? (
            <Text variant="body" tone="slate" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {rec.reason}
            </Text>
          ) : null}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              marginTop: 'var(--space-3)',
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              border: '2px solid var(--color-accent)',
              background: 'var(--color-surface)',
            }}
          >
            <CharmGlyph tint={rec.tint} fill={rec.fill} stroke={rec.deep} />
            <span style={{ minWidth: 0, flex: '1 1 0' }}>
              <Text variant="micro" tone="accent" as="span" style={{ display: 'block' }}>
                Recommended{rec.count > 1 ? ' · ×' + rec.count : ''}
              </Text>
              <Text variant="strong" tone="ink" as="span" style={{ display: 'block' }}>
                {rec.name}
              </Text>
              {ward ? (
                <Text variant="body" tone="muted" as="span" style={{ display: 'block' }}>
                  {rec.count === 1 ? '1 held' : rec.count + ' held'}. It counts as today’s charm.
                </Text>
              ) : (
                <Text variant="body" tone="muted" as="span" style={{ display: 'block' }}>
                  {rec.reason}
                </Text>
              )}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
            <Button tone="secondary" size="md" onClick={v.tcUse} disabled={v.tcBusy}>
              {ward ? 'Use a ' + rec.name : 'Use ' + rec.name + ' today'}
            </Button>
            {ward ? (
              <Button tone="neutral" variant="ghost" size="md" onClick={v.tcWardNo}>
                Let it go, keep today’s charm
              </Button>
            ) : (
              <Button tone="secondary" variant="link" size="sm" onClick={v.tcOpen} style={{ minHeight: '44px' }}>
                Change
              </Button>
            )}
          </div>
          {ward ? (
            <Text variant="small" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
              Pick by midnight to keep your streak. If you don’t, your ward stays saved for another day.
            </Text>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

/** The one-row form: the charm, what it is, and Use / Change. Change opens the same picker. `inline` drops the card,
 * for a row inside another card, with a line above it. */
function TodayCharmRow({ v, inline }: { v: PlannerVals; inline?: boolean }) {
  const used = v.tcUsed;
  const rec = v.tcRec;
  const shown = used || rec;
  const label = used ? 'Today’s charm' : rec ? 'Recommended charm' + (rec.count > 1 ? ' · ×' + rec.count : '') : 'Today’s charm';
  // Use swaps itself for Change once the charm is on, so the focused button goes. Focus then moves to the row's Change
  // (or its heading, once the charm can't be changed), not back to the top of the page.
  const usedName = used ? used.name : '';
  const pressedUse = useRef(false);
  const changeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!usedName || !pressedUse.current) return;
    pressedUse.current = false;
    (changeRef.current ?? document.getElementById('today-charm-label'))?.focus();
  }, [usedName]);
  const use = () => {
    if (v.tcBusy) return;
    pressedUse.current = true;
    v.tcUse?.();
  };
  const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)' } as const;
  const body = (
    <>
      {shown ? <CharmGlyph tint={shown.tint} fill={shown.fill} stroke={shown.deep} size={36} /> : null}
      <span style={{ flex: '1 1 8rem', minWidth: 0 }}>
        <Text tabIndex={-1} variant="micro" tone="accent" as="h2" id="today-charm-label" style={{ margin: 0, outline: 'none' }}>
          {label}
        </Text>
        {shown ? (
          <Text variant="strong" tone="ink" as="span" style={{ display: 'block' }}>
            {shown.name}
            {used ? (
              <Text variant="small" tone="muted" as="span">
                {v.tcCanChange ? ' · on today' : ' · working today'}
              </Text>
            ) : null}
          </Text>
        ) : (
          <Text variant="body" tone="muted" as="span" style={{ display: 'block' }}>
            {v.tcRest}
          </Text>
        )}
      </span>
      <span style={{ display: 'flex', gap: 'var(--space-1)', marginLeft: 'auto' }}>
        {used ? (
          v.tcCanChange ? (
            <Button ref={changeRef} tone="secondary" variant="link" size="sm" onClick={v.tcChange} disabled={v.tcBusy} aria-label="Change today’s charm">
              Change
            </Button>
          ) : null
        ) : rec ? (
          <>
            {/* aria-disabled, not disabled, while it saves: a disabled button would drop focus before the swap. */}
            <Button tone="secondary" size="sm" onClick={use} aria-disabled={v.tcBusy || undefined} aria-label={'Use ' + rec.name + ' today'}>
              Use
            </Button>
            <Button tone="secondary" variant="link" size="sm" onClick={v.tcOpen} aria-label="Change today’s charm">
              Change
            </Button>
          </>
        ) : (
          <Button tone="secondary" size="sm" onClick={v.tcOpen}>
            Pick a charm
          </Button>
        )}
      </span>
    </>
  );
  // Inside another card: a section with a line above it, not a card of its own.
  return inline ? (
    <section aria-labelledby="today-charm-label" style={{ ...row, marginTop: 'var(--space-3)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-line)' }}>
      {body}
    </section>
  ) : (
    <Card as="section" aria-labelledby="today-charm-label" style={{ ...row, marginTop: 'var(--space-3)', padding: 'var(--space-3)' }}>
      {body}
    </Card>
  );
}
