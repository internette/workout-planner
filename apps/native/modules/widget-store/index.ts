import { requireOptionalNativeModule } from 'expo-modules-core';

// What a home screen widget last kept, as JSON, or null (see android/.../WidgetStoreModule.kt). Null too on a build
// made before this was added.
const Native = requireOptionalNativeModule<{ readProps(name: string): string | null }>('WidgetStore');

export function readWidgetProps(name: string): unknown {
  try {
    const raw = Native ? Native.readProps(name) : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
