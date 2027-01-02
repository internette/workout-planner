'use client';
// Sharing a program behind a link. One link per program: sharing again updates what it shows, and stopping turns it
// off. It keeps its own state (loading the link, creating it, copying it) rather than the planner's, as nothing else
// needs it.
import { useEffect, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Dialog } from '@moonshot/design-system/dialog';
import { TextField } from '@moonshot/design-system/text-field';
import { Text } from '@moonshot/design-system/typography';
import { Check, Copy, Download, Info } from '@moonshot/design-system/icons';
import { savePdf } from '@/frontend/shared/programPdf';
import { Callout } from '@moonshot/design-system/callout';
import { SHARE_EMPTY, SHARE_FAILED, SHARE_LINK_NOTE, SHARE_NAME_LABEL, SHARE_NOTES, SHARE_SHOW_NAME, SHARE_STOPPED, STOP_FAILED, shareButton, shareIntro, shareLink, shareReady, sharedLine, shareTitle } from '@moonshot/core/spellbook/share';
import * as db from '@/frontend/data/plannerData';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

type Share = NonNullable<PlannerVals['programShare']>;
type Mode = 'loading' | 'form' | 'link';

const linkOf = (id: string) => shareLink(typeof window === 'undefined' ? '' : window.location.origin, id);

export function ShareProgramDialog({ s }: { s: Share }) {
  const [mode, setMode] = useState<Mode>('loading');
  const [share, setShare] = useState<db.MyShare | null>(null);
  const [justMade, setJustMade] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState(true);
  const [showName, setShowName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [stopped, setStopped] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const program = s.snapshot({ notes, showName });

  // Each time it opens: the link already shared, if any, else the form for a new one.
  useEffect(() => {
    if (!s.open) return;
    let live = true;
    setMode('loading');
    setJustMade(false);
    setCopied(false);
    setError('');
    setStopped(false);
    db.myShare(s.target)
      .then((found) => {
        if (!live) return;
        setShare(found);
        setName(found ? found.name : s.name);
        setMode(found ? 'link' : 'form');
      })
      .catch((e) => live && (setError(String(e?.message || e)), setMode('form')));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.open]);

  // Opened, the PDF maker loads in the background, so making one is quick enough to hand to the share sheet.
  useEffect(() => {
    if (s.open) import('pdf-lib').catch(() => undefined);
  }, [s.open]);

  const fallbackName = s.name;
  const makePdf = async () => {
    setPdfBusy(true);
    setError('');
    try {
      await savePdf(name.trim() || fallbackName, program);
    } catch {
      setError('Couldn’t make the PDF. Try again in a moment.');
    } finally {
      setPdfBusy(false);
    }
  };
  const pdfButton = (
    <Button tone="secondary" size="md" onClick={makePdf} disabled={pdfBusy || !program.workouts.length} style={{ flex: '1 1 140px', whiteSpace: 'nowrap' }}>
      <Download color="var(--color-accent-deep)" size={16} />
      {pdfBusy ? 'Making PDF…' : 'Save as PDF'}
    </Button>
  );
  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const made = await db.shareProgram(s.target, name.trim() || fallbackName, program, share?.id ?? null);
      setShare(made);
      setName(made.name);
      setJustMade(true);
      setMode('link');
    } catch {
      setError(SHARE_FAILED);
    } finally {
      setBusy(false);
    }
  };
  const stop = async () => {
    if (!share) return;
    setBusy(true);
    setError('');
    try {
      await db.stopSharing(share.id);
      setShare(null);
      setStopped(true);
      setMode('form');
    } catch {
      setError(STOP_FAILED);
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(linkOf(share.id));
      setCopied(true);
    } catch {
      // No clipboard (an older browser, or permission refused): the link is there to copy by hand.
      document.querySelector<HTMLInputElement>('[data-share-link]')?.select();
    }
  };
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const nativeShare = () => {
    if (!share) return;
    navigator.share({ title: share.name, text: share.name + ' on Moonshot', url: linkOf(share.id) }).catch(() => undefined);
  };

  const actions =
    mode === 'form' ? (
      <>
        <Button tone="neutral" variant="ghost" size="md" onClick={share ? () => setMode('link') : s.close}>
          {share ? 'Back' : 'Cancel'}
        </Button>
        <Button tone="primary" size="md" onClick={create} disabled={busy || !program.workouts.length}>
          {shareButton(!!share)}
        </Button>
      </>
    ) : mode === 'link' ? (
      <Button tone="primary" size="md" onClick={s.close}>
        Done
      </Button>
    ) : null;

  return (
    <Dialog open={s.open} onClose={s.close} title={shareTitle(s.name)} variant="sheet" actions={actions}>
      {mode === 'loading' ? (
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-4) 0 0' }}>
          Loading…
        </Text>
      ) : null}
      {mode === 'form' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
          {stopped ? (
            <Callout tone="success" icon={<Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />}>
              {SHARE_STOPPED}
            </Callout>
          ) : null}
          <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
            {shareIntro(program, s.asRan, !!share)}
          </Text>
          <TextField label={SHARE_NAME_LABEL} value={name} onChange={(e) => setName(e.target.value)} placeholder={fallbackName} maxLength={80} />
          {!program.workouts.length ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
              {SHARE_EMPTY}
            </Text>
          ) : null}
          <Checkbox switch checked={notes} onChange={setNotes} description={SHARE_NOTES.note}>
            {SHARE_NOTES.label}
          </Checkbox>
          {s.canShowName ? (
            <Checkbox switch checked={showName} onChange={setShowName} description={SHARE_SHOW_NAME.note}>
              {SHARE_SHOW_NAME.label}
            </Checkbox>
          ) : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2) var(--space-3)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-line)' }}>
            <Text variant="body" tone="muted" as="p" style={{ margin: 0, flex: '1 1 100%' }}>
              Or as a file, to print or send: every block and workout, with the name and notes above.
            </Text>
            {pdfButton}
          </div>
          {error ? (
            <Text variant="body" tone="danger" as="p" role="alert" style={{ margin: 0 }}>
              {error}
            </Text>
          ) : null}
        </div>
      ) : null}
      {mode === 'link' && share ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
          {justMade ? (
            <Callout tone="success" icon={<Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />}>
              {shareReady(share.name)}
            </Callout>
          ) : null}
          <TextField label="Link" value={linkOf(share.id)} readOnly data-share-link onFocus={(e) => e.currentTarget.select()} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            {canNativeShare ? (
              <Button tone="primary" size="md" onClick={nativeShare} style={{ flex: '1 1 140px' }}>
                Share…
              </Button>
            ) : null}
            <Button tone="secondary" size="md" onClick={copy} style={{ flex: '1 1 140px', whiteSpace: 'nowrap' }}>
              {copied ? <Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} /> : <Copy color="var(--color-accent-deep)" size={16} />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            {pdfButton}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Info color="var(--color-muted)" size={16} />
            <Text variant="body" tone="muted" style={{ flex: 1 }}>
              {sharedLine(share)}
            </Text>
          </div>
          <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
            {SHARE_LINK_NOTE}
          </Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <Button tone="neutral" variant="ghost" size="sm" onClick={() => setMode('form')} disabled={busy}>
              Update the link
            </Button>
            <Button tone="danger" variant="ghost" size="sm" onClick={stop} disabled={busy} style={{ marginLeft: 'auto' }}>
              Stop sharing
            </Button>
          </div>
          {error ? (
            <Text variant="body" tone="danger" as="p" role="alert" style={{ margin: 0 }}>
              {error}
            </Text>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
