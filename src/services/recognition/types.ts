/**
 * Common contract for every speech-to-text implementation.
 * Each platform adapter (native, web) implements this interface,
 * so the rest of the app only ever talks to SpeechService.
 */
export interface SpeechRecognizer {
  /** Whether this adapter can actually listen on the current runtime (Expo Go, dev build, web). */
  readonly available: boolean;
  /** Human-readable reason when `available` is false (shown in the UI). */
  readonly unavailableReason: string;

  /**
   * Begin listening. Resolves with true when finished setting up,
   * false when the current runtime does not support recognition.
   * `onFinalTranscript` is only called with finalized speech.
   */
  start(
    onFinalTranscript: (text: string) => void,
    onError?: (error: string) => void,
    onEnd?: () => void,
    onVolume?: (level: number) => void
  ): Promise<boolean>;

  /** Stop listening (safe to call even if nothing was started). */
  stop(): void;
}
