import { setAudioModeAsync } from 'expo-audio';
import { getInstrumentSources, InstrumentMode } from './instrument';
import { PlaybackMode } from '../types';

class AudioService {
  private isConfigured = false;
  private hasWarmedUp = false;
  private instrumentMode: InstrumentMode = 'piano';

  /** 'piano' (default) or 'guitar'. Switching rebuilds the active source chain. */
  setInstrumentMode(mode: InstrumentMode) {
    this.instrumentMode = mode;
    // Reset warm-up so the newly selected instrument loads ahead of the next play.
    this.hasWarmedUp = false;
  }

  async configureSession() {
    if (this.isConfigured) return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
      });
      this.isConfigured = true;
    } catch (e) {
      console.warn('Audio config error:', e);
    }
  }

  /** Warm up the primary instrument (e.g. smplr sample download) ahead of first play. */
  async warmUp() {
    if (this.hasWarmedUp) return;
    this.hasWarmedUp = true;
    await getInstrumentSources(this.instrumentMode)[0].warmUp?.();
  }

  /**
   * Plays a note through the first source that succeeds.
   * Throws only if every source fails, so callers can react.
   */
  async playTone(midi: number, durationSec: number = 0.7): Promise<void> {
    await this.configureSession();

    for (const source of getInstrumentSources(this.instrumentMode)) {
      try {
        const handled = await source.play(midi, { durationSec });
        if (handled) return;
      } catch {
        // try next source
      }
    }
    throw new Error('No instrument source could play note ' + midi);
  }

  async playInterval(rootMidi: number, targetMidi: number, mode: PlaybackMode = 'ASCENDING'): Promise<void> {
    await this.warmUp();
    if (mode === 'SIMULTANEOUS') {
      await Promise.all([
        this.playTone(rootMidi, 1.4),
        new Promise((resolve) => setTimeout(resolve, 100)).then(() => this.playTone(targetMidi, 1.4))
      ]);
      return;
    }
    const isGuitar = this.instrumentMode === 'guitar';
    const rootDuration = isGuitar ? 0.5 : 0.45;
    const delay = isGuitar ? 700 : 400;
    await this.playTone(rootMidi, rootDuration);
    await new Promise((resolve) => setTimeout(resolve, delay));
    await this.playTone(targetMidi, 0.6);
  }

  /**
   * Plays a chord voicing (list of absolute MIDI notes, lowest first).
   * SIMULTANEOUS = all notes together; ASCENDING = arpeggio, bottom to top.
   */
  async playVoicing(notes: number[], mode: PlaybackMode = 'ASCENDING'): Promise<void> {
    await this.warmUp();
    if (mode === 'SIMULTANEOUS') {
      await Promise.all(notes.map((midi, i) => new Promise((resolve) => setTimeout(resolve, i * 100)).then(() => this.playTone(midi, 1.6))));
      return;
    }
    for (let i = 0; i < notes.length; i++) {
      const isLast = i === notes.length - 1;
      await this.playTone(notes[i], isLast ? 1.2 : 0.45);
      if (!isLast) {
        await new Promise((resolve) => setTimeout(resolve, 380));
      }
    }
  }
}

export const audioService = new AudioService();
