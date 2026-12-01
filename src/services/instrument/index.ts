import { InstrumentSourceWithWarmUp } from './types';
import { smplrPianoSource } from './SmplrPianoSource';
import { smplrGuitarSource } from './SmplrGuitarSource';
import { generatedWavSource } from './GeneratedWavSource';

export type InstrumentMode = 'piano' | 'guitar';

/**
 * Playback chain, in priority order:
 * - web:            smplr sampled instrument → generated WAV fallback
 * - native (dev bld): smplr via react-native-audio-api → generated WAV fallback
 *                     (Expo Go: polyfill missing → WAV immediately)
 */
export function getInstrumentSources(mode: InstrumentMode = 'piano'): InstrumentSourceWithWarmUp[] {
  const primary = mode === 'guitar' ? smplrGuitarSource : smplrPianoSource;
  return [primary, generatedWavSource];
}

export { InstrumentSourceWithWarmUp } from './types';
