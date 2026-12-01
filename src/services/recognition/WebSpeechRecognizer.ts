import { Platform } from 'react-native';
import { SpeechRecognizer } from './types';

/**
 * Adapter for web (Chrome/Edge/Android WebView). Uses the browser's
 * Web Speech API directly — this is what powers voice input when you run
 * `expo start --web`, no dev build required.
 */
class WebSpeechRecognizer implements SpeechRecognizer {
  available = false;
  unavailableReason = 'Voice input is not supported in this browser. Try Chrome or Edge.';

  private get Recognition(): any {
    if (Platform.OS !== 'web') return null;
    const w = window as any;
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  }

  private recognition: any = null;

  async start(
    onFinalTranscript: (text: string) => void,
    onError?: (error: string) => void,
    onEnded?: () => void
  ): Promise<boolean> {
    const Recognition = this.Recognition;
    if (!Recognition) return false;

    try {
      this.recognition = new Recognition();
      Object.assign(this.recognition, {
        lang: 'en-US',
        continuous: true,
        interimResults: false,
        maxAlternatives: 1
      });

      this.recognition.addEventListener('result', (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal && event.results[i][0]?.transcript?.trim()) {
            onFinalTranscript(event.results[i][0].transcript.trim());
          }
        }
      });
      this.recognition.addEventListener('error', (event: any) => {
        onError?.(event.error ?? 'speech recognition error');
        this.recognition = null;
      });
      this.recognition.addEventListener('end', () => {
        this.recognition = null;
        onEnded?.();
      });

      this.recognition.start();
      return true;
    } catch (e: any) {
      this.recognition = null;
      this.unavailableReason = `Microphone unavailable: ${e?.message ?? 'permission denied'}`;
      return false;
    }
  }

  stop() {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch {
      // already stopped
    }
    this.recognition = null;
  }
}

export const webSpeechRecognizer = new WebSpeechRecognizer();
