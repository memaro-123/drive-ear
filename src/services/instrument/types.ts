/**
 * Contract for note playback sources (sampled smplr piano, generated WAV, etc.)
 * so AudioService can swap/fall back between them transparently.
 */
export interface InstrumentSource {
  /** Schedules/produces a note. Resolves true when handled, false to let the next source try. */
  play(midi: number, options: { durationSec: number; whenSec?: number }): Promise<boolean>;
}

export interface InstrumentSourceWithWarmUp extends InstrumentSource {
  /** Kick off any lazy loading (sample download, AudioContext) ahead of first use. */
  warmUp?(): void;
}
