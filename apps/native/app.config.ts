import './loadEnv';
import type { ExpoConfig } from 'expo/config';

// The phone app's settings. Values that differ per setup come from the environment (EAS keeps them for builds):
// - AUTH0_DOMAIN: Moonshot's Auth0 tenant, such as moonshot.us.auth0.com (the same as the web app's).
// - EXPO_PUBLIC_AUTH0_CLIENT_ID: the phone app's own Auth0 application (a Native one). Not a secret.
// - EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY: the same as the web app's NEXT_PUBLIC_ ones. Not secrets.
// - EXPO_PUBLIC_API_URL: the web app's address, for the server's own features (the coach). No trailing slash.
const domain = process.env.AUTH0_DOMAIN || 'moonshot.example.auth0.com';

const config: ExpoConfig = {
  name: 'Moonshot',
  slug: 'moonshot',
  // The Expo project that builds the app (expo.dev, account internette-moonshot).
  owner: 'internette-moonshot',
  scheme: 'moonshot',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  android: {
    // Google Play never lets this change once the app is published. Auth0's callback URL is built from it.
    package: 'app.moonshot.planner',
    // Health Connect (phone-app spec, rule 67): reading only, what a watch records. Android asks for each one.
    permissions: [
      'android.permission.health.READ_EXERCISE',
      'android.permission.health.READ_HEART_RATE',
      'android.permission.health.READ_TOTAL_CALORIES_BURNED',
      'android.permission.health.READ_DISTANCE',
      'android.permission.health.READ_ELEVATION_GAINED',
    ],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    ['react-native-auth0', { domain }],
    // Auth0's Android sign-in library needs Android 8 (API 26) or newer.
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
    // Health Connect: the screens Android opens from its permission dialog (why Moonshot reads, and its use).
    'react-native-health-connect',
    // The chimes only: no recording, and no playing in the background, which would put a media notification up (a
    // workout notification buzzed the watch and was taken out).
    ['expo-audio', { recordAudioAndroid: false, enableBackgroundPlayback: false, microphonePermission: false }],
    // "Scan another machine": the camera and photos, never the microphone.
    // The home screen widget (phone-app spec, rule 28): Android only for now.
    [
      'expo-widgets',
      {
        enableAndroid: true,
        widgets: [
          {
            name: 'Today',
            displayName: 'Moonshot: today',
            description: 'Today’s workout, your streak and your week.',
            ios: null,
            android: { minWidth: 250, minHeight: 180, targetCellWidth: 4, targetCellHeight: 3, resizeMode: 'both' },
          },
        ],
      },
    ],
    // Moonwalk (moonwalk spec, rule 6): the phone's location only while Moonshot is open on screen, never in the
    // background, as on the web.
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'Moonshot uses your location during a walk, run or ride to find Moonwalk glimmers and count your miles. Your route is never saved.',
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    ['expo-image-picker', { cameraPermission: 'Moonshot uses the camera to read a photo of a gym machine.', photosPermission: 'Moonshot reads a photo of a gym machine you pick.', microphonePermission: false }],
  ],
  experiments: { typedRoutes: false },
  extra: { auth0Domain: domain, eas: { projectId: '733e014f-8181-4a0b-9b25-f69474bc7c85' } },
};

export default config;
