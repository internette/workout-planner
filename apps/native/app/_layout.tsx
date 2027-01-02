import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Auth0Provider } from 'react-native-auth0';
import Constants from 'expo-constants';
import { useTheme } from '../src/ui/theme';
import { PlanProvider } from '../src/data/PlanContext';
import { ChecksProvider } from '../src/data/ChecksContext';
import { CeremonyHost } from '../src/ceremonies/CeremonyHost';

const domain = (Constants.expoConfig?.extra?.auth0Domain as string) || '';
const clientId = process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID || '';

export default function RootLayout() {
  const t = useTheme();
  return (
    <Auth0Provider domain={domain} clientId={clientId}>
      <StatusBar style={t.theme === 'dark' ? 'light' : 'dark'} />
      <PlanProvider>
        <ChecksProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.canvas } }} />
          <CeremonyHost />
        </ChecksProvider>
      </PlanProvider>
    </Auth0Provider>
  );
}
