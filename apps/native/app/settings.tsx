import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ACCENTS, paletteFor } from '@moonshot/design-system/native';
import { accentOpen, lockedThemes } from '@moonshot/core/boss/loot';
import { bossesWon } from '@moonshot/core/profile/summary';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { backupJson, exportName, workoutsCsv } from '@moonshot/core/export/exportData';
import { exportInputFrom, exportSummary } from '@moonshot/core/export/fromPlan';
import { healthWords } from '@moonshot/core/health/watch';
import { api } from '../src/api';
import { connectHealth, disconnectHealth, healthState, type HealthState } from '../src/health/healthConnect';
import { usePlanContext } from '../src/data/PlanContext';
import { shareFile } from '../src/data/exportFile';
import { setSetting, useSettings, type LeaveChoice } from '../src/data/settings';
import { SegmentedControl } from '../src/ui/SegmentedControl';
import { Button } from '../src/ui/Button';
import { SyncPill } from '../src/ui/SyncPill';
import { Sheet, SwitchRow } from '../src/ui/Sheet';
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
 * Settings, from Profile's gear, as the web app has them (profile spec, rules 7–8 and 11–14): Appearance (the color
 * and light or dark, on this phone), During a workout (leaving, the chime, the screen), Getting started (Customize your
 * experience and the tour, on the phone), Your data (the spreadsheet and
 * the backup, made on the phone and handed to Android's share sheet), Account (who is signed in, and Sign out, asking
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
  const settings = useSettings();
  const won = useMemo(() => (model ? bossesWon(model, isoOf(new Date())) : []), [model]);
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

  // Watch and health (phone-app spec, rule 67): Health Connect's state, checked when Settings opens.
  const [health, setHealth] = useState<HealthState | null>(null);
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthNote, setHealthNote] = useState('');
  useEffect(() => {
    void healthState().then((s) => {
      setHealth(s);
      if (s !== 'on' && settings.healthOn) setSetting('healthOn', false);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const connect = async () => {
    setHealthBusy(true);
    setHealthNote('');
    const on = await connectHealth();
    setHealthBusy(false);
    setHealth(on ? 'on' : 'off');
    if (!on) setHealthNote(healthWords.declined);
  };
  const disconnect = async () => {
    await disconnectHealth();
    setHealth('off');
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
          'Appearance',
          <>
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[1] }}>On this phone</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3], marginTop: t.space[4] }}>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Color</Text>
                <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{(ACCENTS.find((a) => a.name === settings.accent) || ACCENTS[0]).label}</Text>
              </View>
              <View accessibilityRole="radiogroup" accessibilityLabel="Color" style={{ flexDirection: 'row', gap: t.space[1] }}>
                {ACCENTS.filter((a) => accentOpen(a.name, won)).map((a) => {
                  const on = a.name === settings.accent;
                  return (
                    <Pressable key={a.name} accessibilityRole="radio" accessibilityLabel={a.label} accessibilityState={{ checked: on }} onPress={() => setSetting('accent', a.name)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <View style={{ width: 32, height: 32, borderRadius: t.radius.full, backgroundColor: a.swatch, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 2 : 0, borderColor: t.colors.ink }}>
                        {on ? (
                          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={paletteFor('light', a.name).surface} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                            <Path d="M5 12l5 5L20 7" />
                          </Svg>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {lockedThemes(won).length
              ? body('Boss loot: ' + lockedThemes(won).map((l) => (ACCENTS.find((a) => a.name === l.accent)?.label ?? l.accent) + ' unlocks when you beat ' + l.boss.replace(/^The /, 'the ')).join('. ') + '.')
              : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3], marginTop: t.space[4] }}>
              <Text style={{ flex: 1, minWidth: 100, color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Theme</Text>
              <View style={{ minWidth: 180 }}>
                <SegmentedControl label="Theme" options={['Light', 'Dark']} value={t.theme === 'dark' ? 'Dark' : 'Light'} onChange={(x) => setSetting('theme', x === 'Dark' ? 'dark' : 'light')} />
              </View>
            </View>
          </>,
        )}

        {card(
          'During a workout',
          <>
            <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold, marginTop: t.space[3] }}>When you leave a workout</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="When you leave a workout" style={{ marginTop: t.space[2], paddingBottom: t.space[4], borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
              {([
                ['ask', 'Ask me each time'],
                ['run', 'Keep the timer running'],
                ['pause', 'Pause the timer'],
              ] as [LeaveChoice, string][]).map(([value, label]) => {
                const on = settings.leave === value;
                return (
                  <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setSetting('leave', value)} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 44 }}>
                    <View style={{ width: 20, height: 20, borderRadius: t.radius.full, borderWidth: 2, borderColor: on ? t.colors.accent : t.colors.outline, alignItems: 'center', justifyContent: 'center' }}>
                      {on ? <View style={{ width: 10, height: 10, borderRadius: t.radius.full, backgroundColor: t.colors.accent }} /> : null}
                    </View>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.base }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: t.colors.ink, fontSize: t.text.base, marginTop: t.space[3] }}>Sound</Text>
            <SwitchRow label="Chime when a rest or hold ends" note="Also ticks softly in a hold’s last 3 seconds. Plays over your music without pausing or lowering it." value={settings.chime} onChange={(on) => setSetting('chime', on)} />
            <Text style={{ color: t.colors.ink, fontSize: t.text.base, marginTop: t.space[3] }}>Screen</Text>
            <SwitchRow label="Keep the screen on during a workout" note="From Start until you finish, paused or not. Battery Saver can overrule it." value={settings.awake} onChange={(on) => setSetting('awake', on)} />
          </>,
        )}

        {health && health !== 'unavailable' ? (
          card(
            healthWords.title,
            <>
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold, marginTop: t.space[3] }}>{healthWords.name}</Text>
              {body(healthWords.about)}
              {health === 'update' ? body(healthWords.update, 'ink') : null}
              {health === 'on' ? (
                <>
                  {body(healthWords.connected(settings.healthRead, Date.now()), 'ink')}
                  <Pressable accessibilityRole="button" onPress={() => void disconnect()} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{healthWords.disconnect}</Text>
                  </Pressable>
                </>
              ) : health === 'off' ? (
                <View style={{ alignSelf: 'flex-start', marginTop: t.space[3] }}>
                  <Button variant="outline" size="sm" label={healthBusy ? healthWords.connecting : healthWords.connect} onPress={() => void connect()} busy={healthBusy} disabled={healthBusy} />
                </View>
              ) : null}
              {healthNote ? (
                <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[2] }}>
                  {healthNote}
                </Text>
              ) : null}
              {body(healthWords.garmin)}
            </>,
          )
        ) : health === 'unavailable' && Platform.OS === 'android' ? (
          card(healthWords.title, body(healthWords.missing))
        ) : null}

        {card(
          'Getting started',
          <>
            {body('Your name, color, what you train and when, and a program to begin with. Or a minute around the app.')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[3] }}>
              <Button variant="outline" size="sm" label="Customize your experience" onPress={() => router.push('/setup')} />
              <Button variant="outline" size="sm" label="Take the tour" onPress={() => router.dismissTo({ pathname: '/home', params: { tour: String(Date.now()) } })} />
            </View>
          </>,
        )}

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
