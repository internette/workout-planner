import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSession } from '../src/auth/useSession';
import { useTheme } from '../src/ui/theme';

/** Where the app opens: the planner when signed in, the front door when not. */
export default function Index() {
  const session = useSession();
  const t = useTheme();
  if (session.loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.canvas }}>
        <ActivityIndicator color={t.colors.accent} accessibilityLabel="Loading" />
      </View>
    );
  }
  return <Redirect href={session.signedIn ? '/home' : '/sign-in'} />;
}
