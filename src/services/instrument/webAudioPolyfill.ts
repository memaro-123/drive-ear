/**
 * Makes smplr's Web Audio stack work inside a native development build.
 *
 * react-native-audio-api implements the Web Audio API on iOS/Android, but it
 * exports constructor classes instead of installing browser globals. smplr
 * expects global `AudioContext` / `OfflineAudioContext` to exist, so we point
 * those globals at the native implementations before smplr is ever required.
 *
 * On web this is a no-op — the browser already provides the real classes.
 *
 * NOTE: `react-native-audio-api` has native code, so it only works in a custom
 * development build (`npx expo run:android` / EAS dev build), not Expo Go.
 */
export function installWebAudioPolyfill(): boolean {
  if (typeof window !== 'undefined' && typeof (window as any).AudioContext === 'function') {
    return true; // real browser Web Audio already available
  }

  let audioApi: any = null;
  try {
    audioApi = require('react-native-audio-api');
  } catch {
    return false; // not in a dev build (e.g. Expo Go)
  }

  if (!audioApi?.AudioContext) return false;

  const globalAny = globalThis as any;
  if (typeof globalAny.AudioContext !== 'function') {
    globalAny.AudioContext = audioApi.AudioContext;
    globalAny.OfflineAudioContext = audioApi.OfflineAudioContext;
    globalAny.webkitAudioContext = audioApi.AudioContext;
  }
  return true;
}
