import { Platform } from 'react-native';
import { SpeechRecognizer } from './types';
import { expoSpeechRecognizer } from './ExpoSpeechRecognizer';
import { webSpeechRecognizer } from './WebSpeechRecognizer';

/**
 * Single entry point for speech-to-text.
 * Selects the right adapter for the current platform; everything upstream
 * (SpeechService, useEarTrainer) depends only on the interface.
 */
export function getSpeechRecognizer(): SpeechRecognizer {
  return Platform.OS === 'web' ? webSpeechRecognizer : expoSpeechRecognizer;
}

export { SpeechRecognizer } from './types';
