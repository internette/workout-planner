'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Moon } from '@moonshot/design-system/icons';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { isoOf } from '@/frontend/shared/helpers';

// Progress: the weekly coach check-in. Claude looks over the last four weeks and suggests what to change; the server
// (/api/coach) keeps each week's check-in, so opening Progress again shows it without asking Claude again. When the
// coach is off, not set up, or for someone it isn't turned on for, the card isn't shown at all.

type Kind = 'heavier' | 'lighter' | 'more_reps' | 'longer_hold' | 'move_day' | 'swap' | 'keep';
type Suggestion = { kind: Kind; workout: string | null; exercise: string | null; text: string };
type CheckIn = { headline: string; summary: string; suggestions: Suggestion[]; createdAt: string; weekStart: string };
type Reply = { state: string; left?: number; checkIn?: CheckIn | null };

const KINDS: Record<Kind, { label: string; color: string }> = {
  heavier: { label: 'Go heavier', color: 'var(--color-pink-deep)' },
  lighter: { label: 'Go lighter', color: 'var(--color-pink-deep)' },
  more_reps: { label: 'More reps', color: 'var(--color-pink-deep)' },
  longer_hold: { label: 'Longer hold', color: 'var(--color-teal-deep)' },
  move_day: { label: 'Move a day', color: 'var(--color-periwinkle-deep)' },
  swap: { label: 'Swap an exercise', color: 'var(--color-periwinkle-deep)' },
  keep: { label: 'Keep it', color: 'var(--color-gold-deep)' },
};

const PROBLEMS: Record<string, string> = {
  limit: 'You’ve used today’s coach requests. Try again tomorrow.',
  refused: 'The coach couldn’t write this one. Try again later.',
  busy: 'The coach is busy right now. Try again in a minute.',
  error: 'The coach didn’t answer. Try again in a moment.',
};

// Suggestions set aside with Not now, per week, on this device only.
const hiddenKey = (weekStart: string) => 'moonshot.coach.hidden.' + weekStart;
function readHidden(weekStart: string): number[] {
  try {
    const raw = localStorage.getItem(hiddenKey(weekStart));
    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}
function writeHidden(weekStart: string, hidden: number[]) {
  try {
    localStorage.setItem(hiddenKey(weekStart), JSON.stringify(hidden));
  } catch {
    /* private mode: it just won't be remembered */
  }
}

const checkedOn = (iso: string) => {
  const dt = new Date(iso);
  return isNaN(dt.getTime()) ? '' : 'Checked in ' + dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

const mark: CSSProperties = {
  width: '36px',
  height: '36px',
  borderRadius: 'var(--radius-full)',
  background: 'var(--gradient-gem)',
  display: 'grid',
  placeItems: 'center',
  flex: 'none',
};

export function CoachCard({ style }: { style?: CSSProperties }) {
  const [reply, setReply] = useState<Reply | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);

  useEffect(() => {
    let live = true;
    fetch('/api/coach?today=' + isoOf(new Date()), { cache: 'no-store' })
      .then((r) => r.json() as Promise<Reply>)
      .then((r) => {
        if (!live) return;
        setReply(r);
        if (r.checkIn) setHidden(readHidden(r.checkIn.weekStart));
      })
      .catch(() => live && setReply({ state: 'error' }));
    return () => {
      live = false;
    };
  }, []);

  const ask = useCallback(async () => {
    setAsking(true);
    setProblem(null);
    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ today: isoOf(new Date()) }),
      });
      const r = (await res.json()) as Reply;
      if (r.state === 'ok' && r.checkIn) {
        setReply(r);
        setHidden(readHidden(r.checkIn.weekStart));
      } else {
        setProblem(PROBLEMS[r.state] ?? PROBLEMS.error);
        setReply((old) => (old ? { ...old, left: r.left ?? old.left } : old));
      }
    } catch {
      setProblem(PROBLEMS.error);
    }
    setAsking(false);
  }, []);

  if (!reply || reply.state !== 'ok') return null;
  const check = reply.checkIn ?? null;
  const left = reply.left ?? 0;
  const shown = check ? check.suggestions.map((s, i) => ({ s, i })).filter(({ i }) => !hidden.includes(i)) : [];

  const notNow = (i: number) => {
    if (!check) return;
    const next = [...hidden, i];
    setHidden(next);
    writeHidden(check.weekStart, next);
  };

  return (
    <Card as="section" aria-labelledby="coach-title" style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span style={mark} aria-hidden="true">
          <Moon color="var(--color-surface)" size={18} />
        </span>
        <div style={{ flex: '1', minWidth: '0' }}>
          <SectionLabel as="h2" label={<span id="coach-title">Weekly check-in</span>} tone="ink" />
          {check ? (
            <Text variant="small" as="p" tone="muted" style={{ margin: 0 }}>
              {checkedOn(check.createdAt)}
            </Text>
          ) : null}
        </div>
      </div>

      <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        {asking ? (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Your coach is reading your last four weeks. This takes about half a minute.
          </Text>
        ) : check ? (
          <>
            {check.headline ? (
              <Text variant="subheading" as="p" style={{ margin: 0 }}>
                {check.headline}
              </Text>
            ) : null}
            <Text variant="body" as="p" tone="ink" style={{ margin: 0 }}>
              {check.summary}
            </Text>
            {shown.length ? (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {shown.map(({ s, i }) => (
                  <li
                    key={i}
                    style={{ background: 'var(--color-mist)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}
                  >
                    <Text variant="micro" as="span" style={{ color: KINDS[s.kind]?.color ?? 'var(--color-slate)' }}>
                      {KINDS[s.kind]?.label ?? 'Suggestion'}
                      {s.exercise ? ' · ' + s.exercise : s.workout ? ' · ' + s.workout : ''}
                    </Text>
                    <Text variant="body" as="p" tone="ink" style={{ margin: 0 }}>
                      {s.text}
                    </Text>
                    {s.kind !== 'keep' ? (
                      <div>
                        <Button type="neutral" ghost size="sm" onClick={() => notNow(i)}>
                          Not now
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            Your coach looks over your last four weeks, set by set, and suggests what to change next week. Nothing
            changes until you edit it yourself.
          </Text>
        )}

        {problem ? (
          <Callout tone="danger" role="alert">
            {problem}
          </Callout>
        ) : null}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)', marginTop: 'var(--space-4)' }}>
        {check ? (
          <Button type="neutral" ghost size="sm" onClick={ask} disabled={asking || left < 1}>
            {asking ? 'Checking in…' : 'Refresh'}
          </Button>
        ) : (
          <Button type="primary" size="md" onClick={ask} disabled={asking || left < 1}>
            {asking ? 'Checking in…' : 'Get this week’s check-in'}
          </Button>
        )}
        <Text variant="small" tone="muted">
          {left < 1 ? 'No coach requests left today' : `${left} coach ${left === 1 ? 'request' : 'requests'} left today`}
        </Text>
      </div>
    </Card>
  );
}
