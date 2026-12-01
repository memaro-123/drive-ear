import { Chord } from '../types';

/**
 * Chord definitions as semitone stacks above the root.
 * Triads have 3 notes (inversions 0-2), seventh/extended chords have 4 (inversions 0-3).
 */
export const CHORDS: Chord[] = [
  {
    id: 'major',
    name: 'Major',
    shortLabel: 'Major',
    stack: [0, 4, 7],
    aliases: ['major', 'major chord', 'major triad']
  },
  {
    id: 'minor',
    name: 'Minor',
    shortLabel: 'Minor',
    stack: [0, 3, 7],
    aliases: ['minor', 'minor chord', 'minor triad']
  },
  {
    id: 'augmented',
    name: 'Augmented',
    shortLabel: 'Aug',
    stack: [0, 4, 8],
    aliases: ['augmented', 'augment', 'aug chord']
  },
  {
    id: 'diminished',
    name: 'Diminished',
    shortLabel: 'Dim',
    stack: [0, 3, 6],
    aliases: ['diminished', 'dim chord']
  },
  {
    id: 'sus2',
    name: 'Suspended Second',
    shortLabel: 'sus2',
    stack: [0, 2, 7],
    aliases: ['suspended second', 'sus 2', 'sus2', 'suspended 2nd', 'suspended two']
  },
  {
    id: 'sus4',
    name: 'Suspended Fourth',
    shortLabel: 'sus4',
    stack: [0, 5, 7],
    aliases: ['suspended fourth', 'sus 4', 'sus4', 'suspended 4th', 'suspended four']
  },
  {
    id: 'dom7',
    name: 'Dominant Seventh',
    shortLabel: '7',
    stack: [0, 4, 7, 10],
    aliases: ['dominant seventh', 'dominant 7th', 'dominant seven', 'dominant']
  },
  {
    id: 'maj7',
    name: 'Major Seventh',
    shortLabel: 'maj7',
    stack: [0, 4, 7, 11],
    aliases: ['major seventh', 'major 7th', 'major seven', 'maj 7']
  },
  {
    id: 'min7',
    name: 'Minor Seventh',
    shortLabel: 'min7',
    stack: [0, 3, 7, 10],
    aliases: ['minor seventh', 'minor 7th', 'minor seven', 'min 7']
  },
  {
    id: 'minMaj7',
    name: 'Minor Major Seventh',
    shortLabel: 'min/maj7',
    stack: [0, 3, 7, 11],
    aliases: ['minor major seventh', 'minor major 7th', 'minor major seven']
  },
  {
    id: 'dim7',
    name: 'Diminished Seventh',
    shortLabel: 'dim7',
    stack: [0, 3, 6, 9],
    aliases: ['diminished seventh', 'diminished 7th', 'diminished seven', 'dim 7']
  },
  {
    id: 'dimMaj7',
    name: 'Diminished Major Seventh',
    shortLabel: 'dim/maj7',
    stack: [0, 3, 6, 11],
    aliases: ['diminished major seventh', 'diminished major 7th', 'diminished major seven']
  },
  {
    id: 'm7b5',
    name: 'Half-Diminished Seventh',
    shortLabel: 'm7♭5',
    stack: [0, 3, 6, 10],
    aliases: ['half diminished', 'half dim', 'minor seven flat five', 'minor 7 flat 5', 'minor seventh flat five']
  },
  {
    id: 'aug7',
    name: 'Augmented Seventh',
    shortLabel: 'aug7',
    stack: [0, 4, 8, 10],
    aliases: ['augmented seventh', 'augmented 7th', 'aug seven', 'aug 7']
  },
  {
    id: 'augMaj7',
    name: 'Augmented Major Seventh',
    shortLabel: 'aug/maj7',
    stack: [0, 4, 8, 11],
    aliases: ['augmented major seventh', 'augmented major 7th', 'augmented major seven', 'aug major 7']
  },
  {
    id: 'maj6',
    name: 'Major Sixth',
    shortLabel: '6',
    stack: [0, 4, 7, 9],
    aliases: ['major sixth chord', 'major six chord', 'six chord', 'sixth chord']
  },
  {
    id: 'm6',
    name: 'Minor Sixth',
    shortLabel: 'm6',
    stack: [0, 3, 7, 9],
    aliases: ['minor sixth chord', 'minor six chord']
  }
];

export const INVERSION_LABELS = ['ROOT', '1st', '2nd', '3rd'];
