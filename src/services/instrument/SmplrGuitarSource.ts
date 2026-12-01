import { InstrumentSource } from './types';
import { installWebAudioPolyfill } from './webAudioPolyfill';

/**
 * Web Audio adapter backed by smplr's Soundfont acoustic_guitar_steel — real
 * sampled steel-string guitar notes fetched once from the CDN and cached in an
 * AudioBuffer.
 *
 * Works on web (browser Web Audio) and in native development builds via the
 * react-native-audio-api polyfill. Loads lazily so Expo Go (no native Web
 * Audio) installs cleanly and simply falls back to the generated WAV source.
 */
class SmplrGuitarSource implements InstrumentSource {
  available = false;

  private guitar: any = null;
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

        const { Soundfont } = require('smplr');
        this.ctx = new AudioContextCtor({ latencyHint: 'interactive' });
        this.guitar = new Soundfont(this.ctx, { instrument: 'acoustic_guitar_steel', volume: 80 });
        await this.guitar.ready;
        this.available = true;
        return true;
      } catch (e: any) {
        console.warn('Smplr guitar load failed:', e?.message);
        return false;
      }
    })();

    return this.loadPromise;
  }

  async warmUp() {
    // ensure() creates the AudioContext synchronously, then loads samples.
    await this.ensure();
    // Resume right away while we are still inside the user's tap. If we wait
    // until the first note is scheduled (after the sample download) some
    // browsers keep the context suspended and the very first chord is silent.
    await this.ensureRunning();
  }

  /** Await a running AudioContext so scheduled notes don't land in the past. */
  private async ensureRunning(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx?.resume) return;
    if (ctx.state === 'running') return;
    try {
      await ctx.resume();
    } catch {
      // Blocked by autoplay policy; the next gesture will retry.
    }
  }

  private schedule(midi: number, durationSec: number, whenSec: number): void {
    // A small lookahead keeps the start time in the future even on a freshly
    // resumed context, where scheduling exactly at currentTime can be dropped.
    const startAt = this.ctx.currentTime + whenSec + 0.03;
    this.guitar.start({
      note: midi,
      velocity: 82,
      time: startAt,
      duration: durationSec
    });
  }

  async play(midi: number, { durationSec, whenSec = 0 }: { durationSec: number; whenSec?: number }): Promise<boolean> {
    if (!this.guitar) {
      const ok = await this.ensure();
      if (!ok) return false;
    }

    try {
      // Wait for the context to actually be running before scheduling. Without
      // this, simultaneous notes are queued at currentTime = 0 while suspended
      // and never sound (ascending only survived because the second note came
      // later, once the context had resumed).
      await this.ensureRunning();
      this.schedule(midi, durationSec, whenSec);
    } catch (e) {
      console.warn('Smplr guitar play failed:', e);
      return false;
    }

    // Sequencing in AudioService is awaited per note, so resolve once the
    // note has finished sounding (delay + duration).
    await new Promise((r) => setTimeout(r, (whenSec + durationSec) * 1000));
    return true;
  }
}

export const smplrGuitarSource = new SmplrGuitarSource();
