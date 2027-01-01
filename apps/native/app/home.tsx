import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { claimsOf, firstName } from '../src/auth/session';
import { useSession } from '../src/auth/useSession';
import { Button } from '../src/ui/Button';
import { useTheme } from '../src/ui/theme';

/**
 * Signed in. For now this proves the sign-in end to end: it greets the person from their ID token and offers Sign out.
 * The plan and the gym screens come in the next steps (docs/specs/phone-app.md).
 */
export default function Home() {
  const t = useTheme();
  const session = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    session.idToken().then((tok) => {
      const c = claimsOf(tok);
      setName(firstName(c));
      setEmail(c?.email || '');
    });
  }, [session.idToken]);

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <View style={{ flex: 1, padding: t.space[7], gap: t.space[4] }}>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
          {name ? `Welcome back, ${name}` : 'Welcome back'}
        </Text>
        {email ? <Text style={{ color: t.colors.slate, fontSize: t.text.base }}>Signed in as {email}</Text> : null}
        <Text style={{ color: t.colors.muted, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>
          Your plan comes to the phone app in the next update.
        </Text>
        <View style={{ marginTop: 'auto' }}>
          <Button variant="outline" label="Sign out" onPress={session.signOut} />
        </View>
      </View>
    </SafeAreaView>
  );
}
