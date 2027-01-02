import { Platform } from 'react-native';
import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  readRecords,
  requestPermission,
  revokeAllPermissions,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { kindOfExercise, watchStatsFromTotals, type WatchStats, type WatchWorkout } from '@moonshot/core/health/watch';
import { setSetting, settingsNow } from '../data/settings';

// Health Connect on the phone (phone-app spec, rules 67–70): reading only, never writing. Android's own screen asks
// for each kind of record; the watch gets there through Garmin Connect. Every read fails quietly (null or nothing),
// since the watch's numbers are extras and the app works the same without them.

const READS = ['ExerciseSession', 'HeartRate', 'TotalCaloriesBurned', 'Distance', 'ElevationGained'] as const;
const PERMISSIONS = READS.map((recordType) => ({ accessType: 'read' as const, recordType }));

export type HealthState = 'unavailable' | 'update' | 'off' | 'on';

let ready: Promise<boolean> | null = null;
const begin = () => (ready = ready || initialize().catch(() => false));

/** Whether Health Connect is on the phone, needs an update, or is connected with the reads Moonshot asks for. */
export async function healthState(): Promise<HealthState> {
  if (Platform.OS !== 'android') return 'unavailable';
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'unavailable';
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'update';
    if (!(await begin())) return 'unavailable';
    const granted = await getGrantedPermissions();
    const has = (t: string) => granted.some((g) => 'recordType' in g && g.recordType === t && g.accessType === 'read');
    return has('ExerciseSession') && has('HeartRate') ? 'on' : 'off';
  } catch {
    return 'unavailable';
  }
}

/** Android's permission screen. True once workouts and heart rate are allowed. */
export async function connectHealth(): Promise<boolean> {
  try {
    if (!(await begin())) return false;
    await requestPermission(PERMISSIONS);
    const on = (await healthState()) === 'on';
    if (on) setSetting('healthOn', true);
    return on;
  } catch {
    return false;
  }
}

export async function disconnectHealth(): Promise<void> {
  setSetting('healthOn', false);
  try {
    await revokeAllPermissions();
  } catch {
    // Already gone.
  }
}

const between = (start: number, end: number) => ({ operator: 'between' as const, startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString() });
const read = () => setSetting('healthRead', Date.now());

/** The watch's workouts between two times, each with its distance and climb. */
export async function watchWorkouts(from: number, to: number): Promise<WatchWorkout[]> {
  if (!settingsNow().healthOn) return [];
  try {
    if (!(await begin())) return [];
    const { records } = await readRecords('ExerciseSession', { timeRangeFilter: between(from, to) });
    const out: WatchWorkout[] = [];
    for (const r of records) {
      const s = Date.parse(r.startTime);
      const e = Date.parse(r.endTime);
      const kind = kindOfExercise(r.exerciseType);
      let miles: number | null = null;
      let climbFt: number | null = null;
      if (kind === 'run' || kind === 'walk' || kind === 'ride') {
        const d = await aggregateRecord({ recordType: 'Distance', timeRangeFilter: between(s, e) }).catch(() => null);
        const c = await aggregateRecord({ recordType: 'ElevationGained', timeRangeFilter: between(s, e) }).catch(() => null);
        miles = d && d.DISTANCE ? d.DISTANCE.inMiles : null;
        climbFt = c && c.ELEVATION_GAINED_TOTAL ? c.ELEVATION_GAINED_TOTAL.inFeet : null;
      }
      out.push({ id: r.metadata?.id || r.startTime, kind, start: s, end: e, miles: miles || null, climbFt: climbFt || null });
    }
    read();
    return out;
  } catch {
    return [];
  }
}

/** The watch's heart rate and calories for a stretch of time, ready to save with a session (rule 68). */
export async function watchStats(start: number, end: number, from?: string): Promise<WatchStats | null> {
  if (!settingsNow().healthOn || end <= start) return null;
  try {
    if (!(await begin())) return null;
    const hr = await aggregateRecord({ recordType: 'HeartRate', timeRangeFilter: between(start, end) }).catch(() => null);
    const cal = await aggregateRecord({ recordType: 'TotalCaloriesBurned', timeRangeFilter: between(start, end) }).catch(() => null);
    read();
    return watchStatsFromTotals({ avg: hr ? hr.BPM_AVG : null, max: hr ? hr.BPM_MAX : null, cal: cal && cal.ENERGY_TOTAL ? cal.ENERGY_TOTAL.inKilocalories : null }, start, end, from);
  } catch {
    return null;
  }
}

