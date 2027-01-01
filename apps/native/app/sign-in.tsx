import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PROVIDERS } from '../src/auth/session';
import { useSession } from '../src/auth/useSession';
import { CONFIGURED } from '../src/api';
import { Button } from '../src/ui/Button';
import { useTheme } from '../src/ui/theme';

/** The front door, with the web's words (docs/specs/getting-in.md, rules 1–2 and 22). */
export default function SignIn() {
  const t = useTheme();
  const session = useSession();
  if (session.signedIn) return <Redirect href="/home" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <View style={{ flex: 1, justifyContent: 'center', padding: t.space[7] }}>
        <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.xl, padding: t.space[6], boxShadow: t.elevation.overlay }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: t.letterSpacing(t.text.sm, 'loose'), textTransform: 'uppercase' }}>
            Welcome back
          </Text>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[2] }}>
            Step back through
          </Text>
          <Text style={{ color: t.colors.muted, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), marginTop: t.space[2] }}>
            Your plan and your Chronicle are right where you left them.
          </Text>

          <View style={{ gap: t.space[3], marginTop: t.space[5] }}>
            {CONFIGURED ? (
              PROVIDERS.map((p) => (
                <Button
                  key={p.id}
                  variant="outline"
                  label={session.busy === p.id ? `Opening ${p.name}…` : `Continue with ${p.name}`}
                  busy={session.busy === p.id}
                  disabled={!!session.busy}
                  onPress={() => session.signIn(p.id)}
                />
              ))
            ) : (
              <Text style={{ color: t.colors.danger, fontSize: t.text.base }}>Sign-in is not set up yet.</Text>
            )}
          </View>

          {session.error ? (
            <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
              {session.error}
            </Text>
          ) : null}

          <Text style={{ color: t.colors.muted, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm), marginTop: t.space[4] }}>
            No password to lose. We only ever read your name and email.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
