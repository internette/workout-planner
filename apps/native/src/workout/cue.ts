import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Vibration } from 'react-native';
import { settingsNow } from '../data/settings';

// The cue when a rest or a timed set runs out, as the web's (live-workout spec, rules 20 and 24): a soft two-note chime
// for a rest, a clearer three-note one for a timed set, a soft tick for each of a timed set's last three seconds, and a
// buzz. The same notes as the web's, made into short sound files.
//
// The sound mixes with music from other apps: it neither pauses nor lowers it (no audio focus is asked for), and it
// only plays while the app is open. Sounds that lowered music were taken out and stay out.

const FILES = {
  rest: require('../../assets/sounds/rest.wav'),
  hold: require('../../assets/sounds/hold.wav'),
  tick: require('../../assets/sounds/tick.wav'),
};

let ready: Promise<void> | null = null;
const players: Partial<Record<keyof typeof FILES, AudioPlayer>> = {};

function prepare() {
  if (!ready)
    ready = setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false, shouldPlayInBackground: false, allowsRecording: false }).catch(() => undefined);
  return ready;
}

async function play(kind: keyof typeof FILES) {
  // Settings → During a workout → Chime when a rest or hold ends: off, no sound (the buzz still comes).
  if (!settingsNow().chime) return;
  try {
    await prepare();
    const p = players[kind] || (players[kind] = createAudioPlayer(FILES[kind]));
    p.seekTo(0);
    p.play();
  } catch {
    // No sound this time; the glow and the words still show.
  }
}

/** A rest (two soft notes) or a timed set (three clearer ones) ran out, with a buzz. */
export function playChime(kind: 'rest' | 'hold') {
  play(kind);
  Vibration.vibrate([0, 200, 100, 200]);
}

/** One of a timed set's last three seconds. */
export const playTick = () => play('tick');
