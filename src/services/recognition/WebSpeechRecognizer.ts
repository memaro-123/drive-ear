import { Platform } from 'react-native';
import { SpeechRecognizer } from './types';

/**
 * Adapter for web (Chrome/Edge/Android WebView). Uses the browser's
 * Web Speech API directly — this is what powers voice input when you run
 * `expo start --web`, no dev build required.
 *
 * A second getUserMedia stream feeds the input-level meter, so the UI can
 * show a live waveform while recognition is active.
 */
class WebSpeechRecognizer implements SpeechRecognizer {
  available = false;
  unavailableReason = 'Voice input is not supported in this browser. Try Chrome or Edge.';

  private recognition: any = null;
  private meter: {
    context: AudioContext;
    stream: MediaStream;
    source: MediaStreamAudioSourceNode;
    timer: ReturnType<typeof setInterval>;
  } | null = null;
  private meterToken = 0;

  private get Recognition(): any {
    if (Platform.OS !== 'web') return null;
    const w = window as any;
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  }

  async start(
    onFinalTranscript: (text: string) => void,
    onError?: (error: string) => void,
    onEnded?: () => void,
    onVolume?: (level: number) => void
  ): Promise<boolean> {
    const Recognition = this.Recognition;
    if (!Recognition) return false;

    this.stopMeter();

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
        this.stopMeter();
      });
      this.recognition.addEventListener('end', () => {
        this.recognition = null;
        this.stopMeter();
        onEnded?.();
      });

      this.recognition.start();
      if (onVolume) void this.startMeter(onVolume);
      return true;
    } catch (e: any) {
      this.recognition = null;
      this.stopMeter();
      this.unavailableReason = `Microphone unavailable: ${e?.message ?? 'permission denied'}`;
      return false;
    }
  }

  stop() {
    this.stopMeter();
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch {
      // already stopped
    }
    this.recognition = null;
  }

  /** Best-effort amplitude meter; failures never block recognition. */
  private async startMeter(onVolume: (level: number) => void) {
    const token = ++this.meterToken;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== this.meterToken) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const AudioContextCtor =
        (window as any).AudioContext ?? (window as any).webkitAudioContext;
      if (!AudioContextCtor) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const context: AudioContext = new AudioContextCtor();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);

      const samples = new Float32Array(analyser.fftSize);
      let smoothed = 0;

      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i += 1) {
          sum += samples[i] * samples[i];
        }
        const rms = Math.sqrt(sum / samples.length);
        const level = Math.min(1, rms * 8);
        // Fast attack, slow release — reads like a voice meter.
        smoothed = level > smoothed ? level : smoothed * 0.8 + level * 0.2;
        onVolume(smoothed);
      }, 60);

      this.meter = { context, stream, source, timer };
      void context.resume();
    } catch {
      // Metering is optional — recognition still works without it.
    }
  }

  private stopMeter() {
    this.meterToken += 1;
    if (!this.meter) return;

    clearInterval(this.meter.timer);
    try {
      this.meter.source.disconnect();
    } catch {
      // already disconnected
    }
    this.meter.stream.getTracks().forEach((track) => track.stop());
    void this.meter.context.close();
    this.meter = null;
  }
}

export const webSpeechRecognizer = new WebSpeechRecognizer();
