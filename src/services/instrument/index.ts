import { InstrumentSourceWithWarmUp } from './types';
import { smplrPianoSource } from './SmplrPianoSource';
import { generatedWavSource } from './GeneratedWavSource';

/**
 * Playback chain, in priority order:
 * - web:            smplr sampled grand piano → generated WAV fallback
 * - native (dev bld): smplr via react-native-audio-api → generated WAV fallback
 *                     (Expo Go: polyfill missing → WAV immediately)
 */
export function getInstrumentSources(): InstrumentSourceWithWarmUp[] {
  return [smplrPianoSource, generatedWavSource];
}

export { InstrumentSourceWithWarmUp } from './types';
