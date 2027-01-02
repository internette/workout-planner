import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, Text, TextInput, View } from 'react-native';
import type { SharedProgram } from '@moonshot/core/sharedProgram';
import {
  PDF_FAILED,
  pdfButton,
  SHARE_EMPTY,
  SHARE_FAILED,
  SHARE_PDF_NOTE,
  SHARE_LINK_NOTE,
  SHARE_NAME_LABEL,
  SHARE_NOTES,
  SHARE_SHOW_NAME,
  SHARE_STOPPED,
  STOP_FAILED,
  shareButton,
  shareIntro,
  shareLink,
  shareReady,
  sharedCopy,
  sharedLine,
  shareTitle,
  type MyShare,
} from '@moonshot/core/spellbook/share';
import { WEB_URL } from '../api';
import { savePdf } from '../data/pdf';
import { usePlanContext } from '../data/PlanContext';
import { myShare, shareProgram, stopSharing, type ShareTarget } from '../data/share';
import { Button } from '../ui/Button';
import { Sheet, SwitchRow } from '../ui/Sheet';
import { useTheme } from '../ui/theme';
import { Body, Micro } from '../ui/Type';

type Mode = 'loading' | 'form' | 'link';

/**
 * Share, as the web's sheet (programs spec, rules 30–31): one link per program or run. Opened, it shows the link already
 * made, else the form (the name on the link, workout notes, and the person's name) with Create link. The link can be
 * shared through Android's share sheet or copied, updated to show the program as it is now, or turned off. It saves
 * through the phone's own database client, as the web does. Save as PDF makes the web's PDF and opens the share sheet.
 */
export function ShareSheet({
  open,
  onClose,
  target,
  name: programName,
  program,
  asRan,
  by,
}: {
  open: boolean;
  onClose: () => void;
  target: ShareTarget;
  name: string;
  program: SharedProgram;
  asRan: boolean;
  /** The name it's shown under when the person chooses to show it. */
  by: string;
}) {
  const t = useTheme();
  const { db } = usePlanContext();
  const [mode, setMode] = useState<Mode>('loading');
  const [share, setShare] = useState<MyShare | null>(null);
  const [justMade, setJustMade] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState(true);
  const [showName, setShowName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [stopped, setStopped] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Each time it opens: the link already made, if any, else the form for a new one.
  useEffect(() => {
    if (!open) return;
    let live = true;
    setMode('loading');
    setJustMade(false);
    setCopied(false);
    setError('');
    setStopped(false);
    myShare(db, target)
      .then((found) => {
        if (!live) return;
        setShare(found);
        setName(found ? found.name : programName);
        setMode(found ? 'link' : 'form');
      })
      .catch(() => {
        if (!live) return;
        setName(programName);
        setError('This needs a connection. Try again when you have signal.');
        setMode('form');
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const shown = sharedCopy(program, { notes, by: showName ? by : null });
  const link = share ? shareLink(WEB_URL, share.id) : '';
  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const made = await shareProgram(db, target, name.trim() || programName, shown, share?.id ?? null);
      setShare(made);
      setName(made.name);
      setJustMade(true);
      setCopied(false);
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
      await stopSharing(db, share.id);
      setShare(null);
      setStopped(true);
      setMode('form');
    } catch {
      setError(STOP_FAILED);
    } finally {
      setBusy(false);
    }
  };
  const makePdf = async () => {
    setPdfBusy(true);
    setError('');
    try {
      await savePdf(name.trim() || programName, shown);
    } catch {
      setError(PDF_FAILED);
    } finally {
      setPdfBusy(false);
    }
  };
  const pdf = <Button variant="outline" label={pdfButton(pdfBusy)} onPress={makePdf} busy={pdfBusy} disabled={pdfBusy || !shown.workouts.length} />;
  const copy = async () => {
    await Clipboard.setStringAsync(link);
    setCopied(true);
  };
  const send = () => {
    if (share) Share.share({ title: share.name, message: share.name + ' on Moonshot ' + link }).catch(() => undefined);
  };

  const notice = (text: string) => (
    <View accessibilityLiveRegion="polite" style={{ marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
      <Body>{'✓ ' + text}</Body>
    </View>
  );
  const failed = error ? (
    <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>
      {error}
    </Body>
  ) : null;
  const field = { color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3] };

  return (
    <Sheet open={open} onClose={onClose} title={shareTitle(programName)}>
      {mode === 'loading' ? (
        <View style={{ paddingVertical: t.space[5] }}>
          <ActivityIndicator accessibilityLabel="Loading" color={t.colors.accent} />
        </View>
      ) : null}
      {mode === 'form' ? (
        <View>
          {stopped ? notice(SHARE_STOPPED) : null}
          <Body tone="muted" style={{ marginTop: t.space[3] }}>
            {shareIntro(shown, asRan, !!share)}
          </Body>
          <Micro style={{ marginTop: t.space[4], marginBottom: t.space[2] }}>{SHARE_NAME_LABEL}</Micro>
          <TextInput accessibilityLabel={SHARE_NAME_LABEL} value={name} onChangeText={setName} placeholder={programName} placeholderTextColor={t.colors.muted} maxLength={80} style={field} />
          {!shown.workouts.length ? (
            <Body tone="muted" style={{ marginTop: t.space[3] }}>
              {SHARE_EMPTY}
            </Body>
          ) : null}
          <SwitchRow label={SHARE_NOTES.label} note={SHARE_NOTES.note} value={notes} onChange={setNotes} />
          <SwitchRow label={SHARE_SHOW_NAME.label} note={SHARE_SHOW_NAME.note} value={showName} onChange={setShowName} />
          <View style={{ marginTop: t.space[4], paddingTop: t.space[3], borderTopWidth: 1, borderTopColor: t.colors.line, gap: t.space[2] }}>
            <Body tone="muted">{SHARE_PDF_NOTE}</Body>
            {pdf}
          </View>
          {failed}
          <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
            <Button variant="quiet" label={share ? 'Back' : 'Cancel'} onPress={share ? () => setMode('link') : onClose} />
            <View style={{ flex: 1 }}>
              <Button size="lg" label={shareButton(!!share)} onPress={create} busy={busy} disabled={busy || !shown.workouts.length} />
            </View>
          </View>
        </View>
      ) : null}
      {mode === 'link' && share ? (
        <View>
          {justMade ? notice(shareReady(share.name)) : null}
          <Micro style={{ marginTop: t.space[4], marginBottom: t.space[2] }}>Link</Micro>
          <Text selectable accessibilityLabel={'Link, ' + link} style={[field, { paddingVertical: t.space[3], textAlignVertical: 'center' }]}>
            {link}
          </Text>
          <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[3] }}>
            <View style={{ flex: 1 }}>
              <Button label="Share…" onPress={send} />
            </View>
            <View style={{ flex: 1 }}>
              <Button variant="outline" label={copied ? '✓ Copied' : 'Copy link'} a11y={copied ? 'Copied' : 'Copy link'} onPress={copy} />
            </View>
          </View>
          <View style={{ marginTop: t.space[2] }}>{pdf}</View>
          <Body tone="muted" style={{ marginTop: t.space[3] }}>
            {sharedLine(share)}
          </Body>
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {SHARE_LINK_NOTE}
          </Body>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[3] }}>
            <Button variant="quiet" size="sm" label="Update the link" onPress={() => setMode('form')} disabled={busy} />
            <Button variant="quiet" tone="danger" size="sm" label="Stop sharing" onPress={stop} disabled={busy} />
          </View>
          {failed}
          <View style={{ marginTop: t.space[3] }}>
            <Button variant="quiet" label="Done" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
