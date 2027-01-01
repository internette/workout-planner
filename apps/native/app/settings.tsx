import { Redirect, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { backupJson, exportName, workoutsCsv } from '@moonshot/core/export/exportData';
import { exportInputFrom, exportSummary } from '@moonshot/core/export/fromPlan';
import { api } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { shareFile } from '../src/data/exportFile';
import { Button } from '../src/ui/Button';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';

const CONFIRM_WORD = 'DELETE';
const FAILURES: Record<string, string> = {
  not_configured: 'Account deletion is not set up yet, so nothing was deleted.',
  signed_out: 'You were signed out, so nothing was deleted. Sign in and try again.',
  failed: 'Something went wrong, and some of your information may already be gone. Try again to finish deleting it.',
  sign_in_remains: 'Your information was deleted, but we could not remove your sign-in. Try again to finish.',
};
const PROVIDERS: Record<string, string> = { 'google-oauth2': 'Google', apple: 'Apple' };

/**
 * Settings, from Profile's gear, as the web app has them (profile spec, rules 11–13): Your data (the spreadsheet and the
 * backup, made on the phone and handed to Android's share sheet), Account (who is signed in, and Sign out, asking
 * first) and Delete account.
 */
export default function Settings() {
  const t = useTheme();
  const router = useRouter();
  const { model, session } = usePlanContext();
  const [busy, setBusy] = useState<'csv' | 'json' | null>(null);
  const [fileError, setFileError] = useState('');
  const [signOut, setSignOut] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [del, setDel] = useState(false);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  const user = session.user as { email?: string; sub?: string } | null;
  const provider = PROVIDERS[(user?.sub || '').split('|')[0]] || '';
  const todayIso = isoOf(new Date());

  const makeFile = async (what: 'csv' | 'json') => {
    if (busy || !model) return;
    setBusy(what);
    setFileError('');
    try {
      const input = exportInputFrom(model, todayIso);
      if (what === 'csv') await shareFile(exportName('workouts', todayIso), workoutsCsv(input), 'text/csv', 'Moonshot workouts');
      else await shareFile(exportName('backup', todayIso), backupJson(input, new Date()), 'application/json', 'Moonshot backup');
    } catch {
      setFileError('Couldn’t make the file. Try again.');
    }
    setBusy(null);
  };
  const leave = async () => {
    setLeaving(true);
    await session.signOut();
    setLeaving(false);
    setSignOut(false);
    router.replace('/sign-in');
  };

  const card = (title: string, children: ReactNode, danger = false) => (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[5], marginTop: t.space[4], borderWidth: danger ? 1 : 0, borderColor: t.colors.danger }}>
      <Text accessibilityRole="header" style={{ color: danger ? t.colors.danger : t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.bold }}>
        {title}
      </Text>
      {children}
    </View>
  );
  const body = (text: string, tone: 'muted' | 'ink' = 'muted') => (
    <Text style={{ color: tone === 'muted' ? t.colors.muted : t.colors.ink, fontSize: t.text.base, marginTop: t.space[2], lineHeight: t.lineHeight(t.text.base) }}>{text}</Text>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Profile</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
          Settings
        </Text>

        {card(
          'Your data',
          <>
            {body('Every workout you’ve done, with each set’s weight and reps, your Chronicle and your personal bests. The spreadsheet opens in Numbers, Excel or Google Sheets; the backup keeps everything.')}
            <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[3] }}>
              <View style={{ flex: 1 }}>
                <Button variant="outline" size="sm" label={busy === 'csv' ? 'Making it…' : 'Spreadsheet'} onPress={() => void makeFile('csv')} disabled={!!busy || !model} />
              </View>
              <View style={{ flex: 1 }}>
                <Button variant="outline" size="sm" label={busy === 'json' ? 'Making it…' : 'Backup'} onPress={() => void makeFile('json')} disabled={!!busy || !model} />
              </View>
            </View>
            {model ? body(exportSummary(model, todayIso)) : null}
            {fileError ? (
              <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[2] }}>
                {fileError}
              </Text>
            ) : null}
          </>,
        )}

        {card(
          'Account',
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3], marginTop: t.space[3] }}>
            <Text style={{ flex: 1, minWidth: 180, color: t.colors.muted, fontSize: t.text.base }}>
              {provider ? 'Signed in with ' + provider : 'Signed in'}
              {user?.email ? (
                <>
                  {' as '}
                  <Text style={{ color: t.colors.ink, fontWeight: t.weight.semibold }}>{user.email}</Text>
                </>
              ) : null}
            </Text>
            <Pressable accessibilityRole="button" onPress={() => setSignOut(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3] }}>
              <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Sign out</Text>
            </Pressable>
          </View>,
        )}

        {card(
          'Delete account',
          <>
            {body('Permanently delete your account and everything in it. This cannot be undone.')}
            <Pressable accessibilityRole="button" onPress={() => setDel(true)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginTop: t.space[2] }}>
              <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Delete my account and information</Text>
            </Pressable>
          </>,
          true,
        )}
      </ScrollView>

      <Sheet open={signOut} onClose={() => setSignOut(false)} title="Sign out?">
        {body('Your plan, streak and chronicle stay exactly as they are. Sign back in with the same account and everything is where you left it.', 'ink')}
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
          <View style={{ flex: 1 }}>
            <Button variant="quiet" label="Cancel" onPress={() => setSignOut(false)} disabled={leaving} />
          </View>
          <View style={{ flex: 1 }}>
            <Button variant="outline" tone="danger" label={leaving ? 'Signing out…' : 'Sign out'} onPress={() => void leave()} disabled={leaving} />
          </View>
        </View>
      </Sheet>

      <DeleteSheet open={del} onClose={() => setDel(false)} onGone={() => void leave()} idToken={session.idToken} />
    </SafeAreaView>
  );
}

function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: t.colors.scrim }} />
      <View style={{ backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, padding: t.space[5], paddingBottom: t.space[7] }}>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
          {title}
        </Text>
        {children}
      </View>
    </Modal>
  );
}

/** Delete your account permanently?: what goes, that there's no way back, and DELETE typed before it works. */
function DeleteSheet({ open, onClose, onGone, idToken }: { open: boolean; onClose: () => void; onGone: () => void; idToken: () => Promise<string | null> }) {
  const t = useTheme();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;
  const close = () => {
    if (busy) return;
    setTyped('');
    setError(null);
    onClose();
  };
  const remove = async () => {
    if (!confirmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api(idToken, '/api/account/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: CONFIRM_WORD }) });
      if (res.ok) {
        // Gone: the sign-in ends too, and the app goes back to its front door.
        onGone();
        return;
      }
      const { error: code } = (await res.json().catch(() => ({}))) as { error?: string };
      setError(FAILURES[code ?? ''] ?? FAILURES.failed);
    } catch {
      setError('We could not reach the server, so nothing was deleted. Check your connection and try again.');
    }
    setBusy(false);
  };
  const line = (text: string) => (
    <Text style={{ color: t.colors.ink, fontSize: t.text.base, marginTop: t.space[1], lineHeight: t.lineHeight(t.text.base) }}>{'•  ' + text}</Text>
  );
  return (
    <Sheet open={open} onClose={close} title="Delete your account permanently?">
      <Text style={{ color: t.colors.slate, fontSize: t.text.base, marginTop: t.space[2], lineHeight: t.lineHeight(t.text.base) }}>This deletes everything you have in Moonshot, and removes your sign-in.</Text>
      <View style={{ marginTop: t.space[3] }}>
        {line('Every workout and exercise you have saved')}
        {line('Your plan, chronicle entries, streak and rank')}
        {line('Your sign-in, including the name and email we hold')}
      </View>
      <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold, marginTop: t.space[3], lineHeight: t.lineHeight(t.text.base) }}>
        This is permanent. There is no way to recover your account or anything in it, by you or by us.
      </Text>
      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>{'Type ' + CONFIRM_WORD + ' to confirm'}</Text>
      <TextInput
        accessibilityLabel={'Type ' + CONFIRM_WORD + ' to confirm'}
        value={typed}
        onChangeText={setTyped}
        placeholder={CONFIRM_WORD}
        placeholderTextColor={t.colors.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!busy}
        onSubmitEditing={() => void remove()}
        style={{ marginTop: t.space[2], minHeight: 48, paddingHorizontal: t.space[3], borderRadius: t.radius.md, borderWidth: 1.5, borderColor: t.colors.outline, color: t.colors.ink, fontSize: t.text.base }}
      />
      {error ? (
        <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
          {error}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
        <View style={{ flex: 1 }}>
          <Button variant="quiet" label="Keep my account" onPress={close} disabled={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <Button tone="danger" label={busy ? 'Deleting…' : 'Delete permanently'} onPress={() => void remove()} disabled={!confirmed || busy} />
        </View>
      </View>
    </Sheet>
  );
}
