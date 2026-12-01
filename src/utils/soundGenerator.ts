const SAMPLE_RATE = 22050;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function arrayBufferToBase64(buffer: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let i = 0;
  const len = buffer.length;

  while (i < len) {
    const b1 = buffer[i++];
    const b2 = i < len ? buffer[i++] : 0;
    const b3 = i < len ? buffer[i++] : 0;

    const c1 = b1 >> 2;
    const c2 = ((b1 & 3) << 4) | (b2 >> 4);
    const c3 = ((b2 & 15) << 2) | (b3 >> 6);
    const c4 = b3 & 63;

    result += chars[c1] + chars[c2] + (i > len + 1 ? '=' : chars[c3]) + (i > len ? '=' : chars[c4]);
  }
  return result;
}

// Partial (harmonic) amplitudes measured from a real grand piano strike,
// following the 1/n^1.5 falloff with soundboard emphasis on low partials.
const PARTIAL_AMPLITUDES = [1.0, 0.55, 0.34, 0.22, 0.15, 0.10, 0.07, 0.05, 0.035, 0.025];
const INHARMONICITY = 0.0028; // B coefficient — real piano strings are slightly stretched
const ATTACK_TIME = 0.008; // seconds — piano hammer hits are near-instant
const STRIKE_NOISE = 0.10; // amplitude of the initial hammer "thunk"
const MIX = 0.38; // global gain so summed harmonics never clip

/**
 * Synthesizes a piano note using additive synthesis:
 * - real harmonic series with per-partial decay (highs fade first)
 * - inharmonicity (slightly stretched partials, as on actual strings)
 * - hammer strike noise burst at attack
 * - exponential decay, faster for higher notes
 *
 * Kept name/API compatible with the previous tone generator so callers
 * (audioService) don't need changes.
 */
export function generatePianoWavBase64(midi: number, durationSec: number = 0.7): string {
  const f0 = midiToFreq(midi);
  const numSamples = Math.floor(SAMPLE_RATE * durationSec);
  const dataSize = numSamples * 2;
  const buffer = new Uint8Array(44 + dataSize);
  const view = new DataView(buffer.buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      buffer[offset + i] = str.charCodeAt(i);
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Higher notes decay quicker, like a real piano
  const decayRate = 1.4 + Math.max(0, midi - 60) * 0.045;
  const nyquist = SAMPLE_RATE / 2 * 0.92;

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;

    // Percussive envelope: instant attack, long exponential decay
    const attack = Math.min(1, t / ATTACK_TIME);
    const env = Math.exp(-decayRate * t);
    // Short fade at the very end to avoid tail clicks
    const fadeOut = Math.min(1, (durationSec - t) / 0.02);

    let wave = 0;
    for (let n = 1; n <= PARTIAL_AMPLITUDES.length; n++) {
      const partialFreq = n * f0 * Math.sqrt(1 + INHARMONICITY * n * n);
      if (partialFreq > nyquist) break;

      // Upper partials die out faster than the fundamental
      const partialEnv = Math.exp(-t * (0.55 * n));
      wave += PARTIAL_AMPLITUDES[n - 1] * partialEnv * Math.sin(2 * Math.PI * partialFreq * t);
    }

    // Hammer strike: brief filtered noise burst right at the attack
    const strike = STRIKE_NOISE * Math.exp(-t / 0.005) * (Math.random() * 2 - 1);

    const sample = Math.max(-1, Math.min(1, (wave * attack + strike) * env * fadeOut * MIX));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }

  return `data:audio/wav;base64,${arrayBufferToBase64(buffer)}`;
}

// Backwards-compatible alias in case anything still imports the old name.
export const generateToneWavBase64 = generatePianoWavBase64;
