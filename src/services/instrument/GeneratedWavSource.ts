import { createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { generatePianoWavBase64 } from '../../utils/soundGenerator';
import { InstrumentSource } from './types';

/**
 * Fallback/offline source: synthesizes a piano-like note with additive
 * synthesis and renders it to a WAV file played through expo-audio.
 * Works everywhere, including native.
 */
class GeneratedWavSource implements InstrumentSource {
  async play(midi: number, { durationSec, whenSec = 0 }: { durationSec: number; whenSec?: number }): Promise<boolean> {
    if (whenSec > 0) {
      await new Promise((r) => setTimeout(r, whenSec * 1000));
    }

    try {
      const dataUri = generatePianoWavBase64(midi, durationSec);
      const base64Data = dataUri.replace('data:audio/wav;base64,', '');

      // Modern SDK 54+ FileSystem API
      const file = new File(Paths.cache, `piano_${midi}_${Date.now()}.wav`);
      file.create({ overwrite: true });
      file.write(base64Data, { encoding: 'base64' });

      const player = createAudioPlayer({ uri: file.uri });
      player.play();

      // Clean up player and temp file after duration
      setTimeout(() => {
        try {
          player.release();
          if (file.exists) {
            file.delete();
          }
        } catch (err) {
          // Ignore cleanup errors
        }
      }, Math.ceil((durationSec + 0.3) * 1000));

      await new Promise((r) => setTimeout(r, durationSec * 1000));
      return true;
    } catch (e) {
      console.warn('Generated WAV play failed:', e);
      return false;
    }
  }
}

export const generatedWavSource = new GeneratedWavSource();
