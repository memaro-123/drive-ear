import * as Speech from 'expo-speech';
import { getSpeechRecognizer } from './recognition';

/**
 * Facade over text-to-speech + speech-to-text.
 * Recognition is delegated to a platform adapter (see ./recognition).
 */
class SpeechService {
  private recognizer = getSpeechRecognizer();

  /** Whether recognition was actually started in the current session. */
  voiceAvailable = false;
  /** Reason voice input is off, for display. Empty string when available. */
  unavailableReason = '';

  async speak(text: string): Promise<void> {
    return new Promise((resolve) => {
      Speech.speak(text, {
        rate: 1.05,
        pitch: 1.0,
        onDone: resolve,
        onError: () => resolve(),
      });
    });
  }

  async startListening(onTextDetected: (text: string) => void): Promise<boolean> {
    const started = await this.recognizer.start(onTextDetected);
    this.voiceAvailable = started;
    this.unavailableReason = started ? '' : this.recognizer.unavailableReason;
    return started;
  }

  async stopListening() {
    this.recognizer.stop();
  }
}

export const speechService = new SpeechService();
