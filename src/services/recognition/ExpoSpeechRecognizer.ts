import { Platform } from 'react-native';
import { SpeechRecognizer } from './types';

/**
 * Adapter for Android/iOS (dev builds). Uses expo-speech-recognition.
 *
 * NOTE: The native module requires a custom development build — it is NOT
 * part of the Expo Go binary. To avoid crashing Expo Go at import time the
 * module is loaded lazily inside a try/catch, and `available` reports false
 * when running in Expo Go.
 */
class ExpoSpeechRecognizer implements SpeechRecognizer {
  available = false;
  unavailableReason = 'Voice input needs a custom development build. Tap the interval buttons instead.';

  private nativeModule: any = null;
  private emitter: any = null;

  private load(): boolean {
    if (Platform.OS === 'web') return false;
    if (this.nativeModule) return true;

    try {
      // Lazily require so Expo Go never executes this at module load.
      const ns = require('expo-speech-recognition');
      this.nativeModule = ns.ExpoSpeechRecognitionModule;
      return true;
    } catch {
      return false;
    }
  }

  async start(
    onFinalTranscript: (text: string) => void,
    onError?: (error: string) => void,
    onEnded?: () => void,
    onVolume?: (level: number) => void
  ): Promise<boolean> {
    if (!this.load()) return false;

    try {
      await this.nativeModule.requestPermissionsAsync?.();
      this.emitter = this.nativeModule;

      const onResult = (event: { transcript: string; isFinal: boolean }) => {
        if (event.isFinal && event.transcript.trim()) {
          onFinalTranscript(event.transcript.trim());
        }
      };
      const onErrorEvent = (event: { error: string }) => {
        onError?.(event.error);
        this.teardownListeners();
      };
      const onEnd = () => {
        this.teardownListeners();
        onEnded?.();
      };
      // expo-speech-recognition reports input volume in roughly -2..10 dB.
      const onVolumeChange = (event: { value: number }) => {
        onVolume?.(Math.min(1, Math.max(0, event.value / 8)));
      };

      this.nativeModule.addListener('result', onResult);
      this.nativeModule.addListener('error', onErrorEvent);
      this.nativeModule.addListener('end', onEnd);
      if (onVolume) this.nativeModule.addListener('volumechange', onVolumeChange);
      this._activeListeners = onVolume
        ? ['result', 'error', 'end', 'volumechange']
        : ['result', 'error', 'end'];

      this.nativeModule.start({
        lang: 'en-US',
        continuous: true,
        interimResults: false,
        maxAlternatives: 1,
        volumeChangeEventOptions: {
          enabled: Boolean(onVolume),
          intervalMillis: 100
        }
      });
      return true;
    } catch (e: any) {
      this.available = false;
      this.unavailableReason = `Microphone unavailable: ${e?.message ?? 'permission denied'}`;
      return false;
    }
  }

  private _activeListeners: string[] = [];

  private teardownListeners() {
    if (!this.nativeModule) return;
    for (const name of this._activeListeners) {
      this.nativeModule.removeAllListeners?.(name);
    }
    this._activeListeners = [];
  }

  stop() {
    if (!this.nativeModule || !this._activeListeners.length) return;
    try {
      this.nativeModule.abort();
    } catch {
      // already stopped
    }
    this.teardownListeners();
  }
}

export const expoSpeechRecognizer = new ExpoSpeechRecognizer();
