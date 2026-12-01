import { InstrumentSource } from './types';
import { installWebAudioPolyfill } from './webAudioPolyfill';

/**
 * Web Audio adapter backed by smplr's SplendidGrandPiano — real sampled
 * grand piano notes fetched once from the CDN and cached in an AudioBuffer.
 *
 * Works on web (browser Web Audio) and in native development builds via the
 * react-native-audio-api polyfill. Loads lazily so Expo Go (no native Web
 * Audio) installs cleanly and simply falls back to the generated WAV source.
 */
class SmplrPianoSource implements InstrumentSource {
  available = false;

  private piano: any = null;
  private ctx: any = null;
  private loadPromise: Promise<boolean> | null = null;

  private ensure(): Promise<boolean> {
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = (async () => {
      try {
        // Installs global AudioContext/OfflineAudioContext on native dev builds.
        if (!installWebAudioPolyfill()) return false;
        const AudioContextCtor =
          (globalThis as any).AudioContext ??
          (typeof window !== 'undefined' ? (window as any).AudioContext : undefined) ??
          (typeof window !== 'undefined' ? (window as any).webkitAudioContext : undefined);
        if (!AudioContextCtor) return false;

        const { SplendidGrandPiano } = require('smplr');
        this.ctx = new AudioContextCtor({ latencyHint: 'interactive' });
        this.piano = new SplendidGrandPiano(this.ctx);
        await this.piano.ready;
        this.available = true;
        return true;
      } catch (e: any) {
        console.warn('Smplr piano load failed:', e?.message);
        return false;
      }
    })();

    return this.loadPromise;
  }

  warmUp() {
    this.ensure();
  }

  private schedule(midi: number, durationSec: number, whenSec: number): void {
    this.ctx.resume?.().catch?.(() => {});
    this.piano.start({
      note: midi,
      velocity: 82,
      time: this.ctx.currentTime + whenSec,
      duration: durationSec
    });
  }

  async play(midi: number, { durationSec, whenSec = 0 }: { durationSec: number; whenSec?: number }): Promise<boolean> {
    if (!this.piano) {
      const ok = await this.ensure();
      if (!ok) return false;
    }

    try {
      this.schedule(midi, durationSec, whenSec);
    } catch (e) {
      console.warn('Smplr play failed:', e);
      return false;
    }

    // Sequencing in AudioService is awaited per note, so resolve once the
    // note has finished sounding (delay + duration).
    await new Promise((r) => setTimeout(r, (whenSec + durationSec) * 1000));
    return true;
  }
}

export const smplrPianoSource = new SmplrPianoSource();
