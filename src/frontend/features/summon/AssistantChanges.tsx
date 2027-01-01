'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Chip } from '@moonshot/design-system/chip';
import { Dialog } from '@moonshot/design-system/dialog';
import { Check, Close } from '@moonshot/design-system/icons';
import { ListRow } from '@moonshot/design-system/list-row';
import { canUndo, listAssistantChanges, markSeen, type AssistantChange } from '@/frontend/data/planner/assistantChanges';
import { isoOf } from '@/frontend/shared/helpers';
import { noticeText, sendersOf, whenText } from './assistantNotice';

// What Claude or ChatGPT changed straight away through the connector (docs/specs/assistant-plans.md, rules 41–44,
// option A of the mockup): the usual notice at the top of the Calendar, with Undo for one change or See them for
// several, which opens a sheet listing the week's changes, each with its own Undo.

const FAILED = 'That didn’t go through. Try again in a moment.';

export function AssistantChanges({ onUndo }: { onUndo: (c: AssistantChange) => Promise<boolean> }) {
  const [all, setAll] = useState<AssistantChange[]>([]);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  // Put away in this visit: saving that takes a moment, and the notice shouldn't come back meanwhile.
  const away = useRef(new Set<string>());

  const look = useCallback(async () => {
    const list = await listAssistantChanges(isoOf(new Date())).catch(() => null);
    // Can't be read (offline, say): nothing shows.
    setAll(list ?? []);
  }, []);
  useEffect(() => {
    void look();
    // Coming back from the chat is when a change is most likely.
    const onFocus = () => document.visibilityState === 'visible' && void look();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [look]);

  const fresh = all.filter((c) => !c.seen && !c.undone && !away.current.has(c.id));
  const putAway = (list: AssistantChange[]) => {
    list.forEach((c) => away.current.add(c.id));
    setAll((a) => [...a]);
    void markSeen(list.map((c) => c.id)).catch(() => undefined);
  };
  const undo = async (c: AssistantChange) => {
    setBusy(c.id);
    setProblem('');
    const ok = await onUndo(c);
    setBusy('');
    if (!ok) {
      setProblem(FAILED);
      return;
    }
    away.current.add(c.id);
    setAll((a) => a.map((x) => (x.id === c.id ? { ...x, undone: true, seen: true } : x)));
    if (!open) setDone('Put back as it was.');
  };
  const close = () => {
    putAway(fresh);
    setOpen(false);
    setProblem('');
  };

  const text = done || noticeText(fresh);
  const now = new Date();

  return (
    <>
      {text ? (
        <Callout
          tone="success"
          icon={<Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />}
          action={
            <>
              {!done && fresh.length === 1 && canUndo(fresh[0], all) ? (
                <Button tone="secondary" variant="link" size="sm" onClick={() => void undo(fresh[0])} disabled={!!busy} style={{ minHeight: '44px' }}>
                  Undo
                </Button>
              ) : null}
              {!done && fresh.length > 1 ? (
                <Button tone="secondary" variant="link" size="sm" onClick={() => setOpen(true)} style={{ minHeight: '44px' }}>
                  See them
                </Button>
              ) : null}
              <IconButton label="Dismiss" size="md" onClick={() => (done ? setDone('') : putAway(fresh))}>
                <Close color="var(--color-muted)" strokeWidth={2.2} size={14} />
              </IconButton>
            </>
          }
          style={{ marginTop: 'var(--space-4)' }}
        >
          {text}
          {problem && !open ? <div>{problem}</div> : null}
        </Callout>
      ) : null}
      <Dialog
        open={open}
        onClose={close}
        variant="sheet"
        title={`Changes from ${sendersOf(all)}`}
        description="Made in your chats this week. Each can be undone for a week."
        actions={
          <Button tone="secondary" size="md" fullWidth onClick={close}>
            Done
          </Button>
        }
      >
        <div>
          {all.map((c) => {
            const can = canUndo(c, all);
            return (
              <ListRow
                key={c.id}
                variant="plain"
                title={c.text}
                meta={[whenText(c.at, now), !c.undone && !can ? 'Undo the later change first' : ''].filter(Boolean).join(' · ')}
                end="none"
                status={c.undone ? <Chip tone="neutral" size="xs">Undone</Chip> : undefined}
                action={
                  !c.undone && can ? (
                    <Button tone="secondary" variant="link" size="sm" onClick={() => void undo(c)} disabled={!!busy} style={{ minHeight: '44px' }}>
                      {busy === c.id ? 'Undoing…' : 'Undo'}
                    </Button>
                  ) : undefined
                }
              />
            );
          })}
          {problem && open ? <div role="alert" style={{ color: 'var(--color-danger)', marginTop: 'var(--space-2)' }}>{problem}</div> : null}
        </div>
      </Dialog>
    </>
  );
}
