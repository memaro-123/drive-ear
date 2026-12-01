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
      // Give the audio context a moment to be fully running before scheduling
      // simultaneous notes; otherwise the first chord's notes can be dropped.
      await new Promise((r) => setTimeout(r, 100));
      await Promise.all([
        this.playTone(rootMidi, 1.4),
        this.playTone(targetMidi, 1.4)
      ]);
      return;
    }
    await this.playTone(rootMidi, 0.45);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await this.playTone(targetMidi, 0.6);
  }

  /**
   * Plays a chord voicing (list of absolute MIDI notes, lowest first).
   * SIMULTANEOUS = all notes together; ASCENDING = arpeggio, bottom to top.
   */
  async playVoicing(notes: number[], mode: PlaybackMode = 'ASCENDING'): Promise<void> {
    await this.warmUp();
    if (mode === 'SIMULTANEOUS') {
      // Small delay to ensure context is fully running before scheduling simultaneous notes
      await new Promise((r) => setTimeout(r, 100));
      await Promise.all(notes.map((midi) => this.playTone(midi, 1.6)));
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
