import * as Speech from 'expo-speech';
import { getSpeechRecognizer } from './recognition';

/**
 * 1.0 is the platform's "normal" rate. A hair under makes feedback feel
 * calmer and clearer, which matters when it plays over road noise.
 */
const SPEECH_RATE = 0.95;
const SPEECH_PITCH = 1.0;

// Names/identifiers of voices that tend to sound human on the major platforms.
const NATURAL_MARKERS = /\b(natural|neural|premium|enhanced)\b/i;
const WELL_KNOWN_VOICES =
  /\b(aria|jenny|guy|sonia|libby|ryan|ava|samantha|allison|serena|daniel|karen|moira|tessa|fiona|alex|zira|david|mark|hazel|susan|george)\b/i;
// macOS/iOS novelty voices: they are fun, but wrong for quiz feedback.
const NOVELTY_VOICES =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|princess|deranged|hysterical)\b/i;

/** Higher is better. Voices that are not English are effectively excluded. */
function scoreVoice(voice: Speech.Voice): number {
  const descriptor = `${voice.name} ${voice.identifier}`.toLowerCase();
  const language = voice.language.toLowerCase();

  let score = 0;

  if (language === 'en-us') score += 30;
  else if (language === 'en-gb') score += 25;
  else if (language.startsWith('en')) score += 15;
  else score -= 200;

  if (voice.quality === Speech.VoiceQuality.Enhanced) score += 40;
  if (NATURAL_MARKERS.test(descriptor)) score += 80;
  if (WELL_KNOWN_VOICES.test(descriptor)) score += 30;
  if (/\bcompact\b/.test(descriptor)) score -= 40;
  if (NOVELTY_VOICES.test(descriptor)) score -= 200;

  return score;
}

/** Resolve after `ms` so a browser that never reports voices can't block speech. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let cachedVoice: string | undefined;
let voicesLoaded = false;

async function pickVoice(): Promise<string | undefined> {
  if (voicesLoaded) return cachedVoice;

  try {
    // Web gets its voice list asynchronously, so give it a moment.
    const voices = await withTimeout(Speech.getAvailableVoicesAsync(), 400);
    if (!voices || voices.length === 0) return undefined;

    let best: Speech.Voice | undefined;
    let bestScore = 0;
    for (const voice of voices) {
      const score = scoreVoice(voice);
      if (!best || score > bestScore) {
        best = voice;
        bestScore = score;
      }
    }

    voicesLoaded = true;
    cachedVoice = best && bestScore > 0 ? best.identifier : undefined;
    return cachedVoice;
  } catch {
    // Fall back to the system default voice.
    return undefined;
  }
}

function resetVoiceCache() {
  voicesLoaded = false;
  cachedVoice = undefined;
}

/** Speak once. Resolves true when the utterance completed (or was stopped). */
function speakText(text: string, voice?: string): Promise<boolean> {
  return new Promise((resolve) => {
    Speech.speak(text, {
      rate: SPEECH_RATE,
      pitch: SPEECH_PITCH,
      ...(voice ? { voice } : { language: 'en-US' }),
      onDone: () => resolve(true),
      onStopped: () => resolve(true),
      onError: () => resolve(false)
    });
  });
}

/**
 * Facade over text-to-speech + speech-to-text.
 * Recognition is delegated to a platform adapter (see ./recognition).
 */
class SpeechService {
  private recognizer = getSpeechRecognizer();

  /** Whether recognition was actually started in the current session. */
  voiceAvailable = false;
  /** True while the recognizer is actively listening. */
  listening = false;
  /** Reason voice input is off, for display. Empty string when available. */
  unavailableReason = '';

  /** Guards against a stale "ended" event from a previous listening session. */
  private session = 0;

  async speak(text: string): Promise<void> {
    const voice = await pickVoice();

    if (voice) {
      const spoken = await speakText(text, voice);
      if (spoken) return;
      // The cached voice may have been removed — retry with the default.
      resetVoiceCache();
    }

    await speakText(text);
  }

  async startListening(
    onTextDetected: (text: string) => void,
    onEnded?: () => void,
    onVolume?: (level: number) => void
  ): Promise<boolean> {
    const session = ++this.session;
    let ended = false;
    const started = await this.recognizer.start(
      onTextDetected,
      undefined,
      () => {
        if (session !== this.session) return;
        ended = true;
        this.listening = false;
        onVolume?.(0);
        onEnded?.();
      },
      onVolume
    );
    if (session !== this.session) return false;

    const active = started && !ended;
    if (!active) onVolume?.(0);
    this.listening = active;
    this.voiceAvailable = active;
    this.unavailableReason = active ? '' : this.recognizer.unavailableReason;
    return active;
  }

  async stopListening() {
    this.session++;
    this.listening = false;
    this.recognizer.stop();
  }

  /** Load available voices ahead of time so the first feedback speak isn't delayed. */
  async prewarm() {
    await pickVoice();
  }
}

export const speechService = new SpeechService();
