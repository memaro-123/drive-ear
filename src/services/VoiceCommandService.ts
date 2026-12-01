import { MatchingService } from './MatchingService';

export type VoiceCommand = 'END' | 'REPEAT';

/**
 * Whole-word command detection so ordinary answer phrases ("major and ...")
 * can never be mistaken for a command. "end" is matched as its own word, so
 * words like "suspended" or "weekend" are safe.
 */
const END_COMMAND = /\b(end|stop|finish|quit|done)\b/;
const REPEAT_COMMAND = /\b(repeat|again|huh|what|pardon|replay|once more)\b/i;

export function parseVoiceCommand(raw: string): VoiceCommand | null {
  const text = MatchingService.cleanInput(raw);
  if (!text) return null;

  if (END_COMMAND.test(text)) return 'END';
  if (REPEAT_COMMAND.test(text)) return 'REPEAT';
  return null;
}
