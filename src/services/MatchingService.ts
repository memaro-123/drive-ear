import { INTERVALS } from '../constants/intervals';
import { MatchableAnswer } from '../types';

export class MatchingService {
  static cleanInput(raw: string): string {
    return raw
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\b(is it|i think|a|an|the)\b/g, '')
      // A trailing "chord"/"triad" is just extra description. Dropping it
      // lets "half diminished chord" match "half diminished" instead of the
      // shorter "diminished" alias hiding inside it.
      .replace(/\b(chord|triad)s?\s*$/, '')
      .trim();
  }

  /**
   * Matches transcript against the possible answers (intervals while in the
   * interval drill, enabled chords while in the chord drill).
   * Alias pairs are tried longest-first so e.g. "minor major seventh" wins
   * over the shorter "major"/"minor" aliases contained within it.
   */
  static findMatch(rawInput: string, candidates: MatchableAnswer[] = INTERVALS): MatchableAnswer | null {
    const text = this.cleanInput(rawInput);
    if (!text) return null;

    const pairs: { candidate: MatchableAnswer; alias: string }[] = [];
    for (const candidate of candidates) {
      for (const alias of candidate.aliases) {
        // Normalize aliases the same way as the transcript so custom names
        // such as "Power Chord" still match when the trailing word is dropped.
        const normalized = this.cleanInput(alias);
        if (normalized) pairs.push({ candidate, alias: normalized });
      }
    }
    pairs.sort((p, q) => q.alias.length - p.alias.length);

    for (const { candidate, alias } of pairs) {
      if (text === alias) return candidate;
    }

    for (const { candidate, alias } of pairs) {
      if (text.includes(alias)) return candidate;
    }

    for (const { candidate, alias } of pairs) {
      if (this.fuzzyScore(text, alias) >= 0.75) return candidate;
    }

    return null;
  }

  private static fuzzyScore(s1: string, s2: string): number {
    const longer = s1.length > s2.length ? s1 : s2;
    const shorter = s1.length > s2.length ? s2 : s1;
    if (longer.length === 0) return 1.0;

    const costs = [];
    for (let i = 0; i <= longer.length; i++) {
      let lastValue = i;
      for (let j = 0; j <= shorter.length; j++) {
        if (i === 0) costs[j] = j;
        else if (j > 0) {
          let newValue = costs[j - 1];
          if (longer.charAt(i - 1) !== shorter.charAt(j - 1)) {
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          }
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
      if (i > 0) costs[shorter.length] = lastValue;
    }
    return (longer.length - costs[shorter.length]) / longer.length;
  }
}
