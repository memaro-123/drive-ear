import { Chord } from '../types';

/**
 * Chord definitions as semitone stacks above the root.
 * Triads have 3 notes (inversions 0-2), seventh/extended chords have 4 (inversions 0-3).
 *
 * `shortLabel` is what the answer buttons show, so it should read like the
 * phrase a player would actually say out loud. `aliases` are the accepted
 * spoken answers. Keep every label's normalized form in its alias list, and
 * make aliases specific enough that they cannot be mistaken for another
 * chord (e.g. "major six" instead of a bare "six", "dominant seven" instead
 * of a bare "seven").
 */
export const CHORDS: Chord[] = [
  {
    id: 'major',
    name: 'Major triad',
    shortLabel: 'Major triad',
    stack: [0, 4, 7],
    aliases: ['major', 'major chord', 'major triad']
  },
  {
    id: 'minor',
    name: 'Minor triad',
    shortLabel: 'Minor triad',
    stack: [0, 3, 7],
    aliases: ['minor', 'minor chord', 'minor triad']
  },
  {
    id: 'augmented',
    name: 'Augmented triad',
    shortLabel: 'Augmented triad',
    stack: [0, 4, 8],
    aliases: ['augmented', 'augmented chord', 'augmented triad', 'aug', 'aug chord']
  },
  {
    id: 'diminished',
    name: 'Diminished triad',
    shortLabel: 'Diminished triad',
    stack: [0, 3, 6],
    aliases: ['diminished', 'diminished chord', 'diminished triad', 'dim', 'dim chord']
  },
  {
    id: 'sus2',
    name: 'Suspended Second',
    shortLabel: 'Sus 2',
    stack: [0, 2, 7],
    aliases: [
      'sus 2',
      'sus2',
      'sus two',
      'suspended second',
      'suspended 2nd',
      'suspended two',
      'sus second',
      'sus 2nd'
    ]
  },
  {
    id: 'sus4',
    name: 'Suspended Fourth',
    shortLabel: 'Sus 4',
    stack: [0, 5, 7],
    aliases: [
      'sus 4',
      'sus4',
      'sus four',
      'suspended fourth',
      'suspended 4th',
      'suspended four',
      'sus fourth',
      'sus 4th'
    ]
  },
  {
    id: 'dom7',
    name: 'Dominant Seventh',
    shortLabel: 'Dominant 7th',
    stack: [0, 4, 7, 10],
    aliases: [
      'dominant seven',
      'dominant seventh',
      'dominant 7',
      'dominant 7th',
      'dominant seven chord',
      'dominant seventh chord',
      'dominant chord',
      'dominant',
      'seven',
      'seventh',
      'seven chord',
      'seventh chord',
      '7',
      '7th'
    ]
  },
  {
    id: 'maj7',
    name: 'Major Seventh',
    shortLabel: 'Major 7th',
    stack: [0, 4, 7, 11],
    aliases: [
      'major seven',
      'major seventh',
      'major 7',
      'major 7th',
      'major seven chord',
      'major seventh chord',
      'major 7 chord',
      'maj seven',
      'maj 7',
      'maj7'
    ]
  },
  {
    id: 'min7',
    name: 'Minor Seventh',
    shortLabel: 'Minor 7th',
    stack: [0, 3, 7, 10],
    aliases: [
      'minor seven',
      'minor seventh',
      'minor 7',
      'minor 7th',
      'minor seven chord',
      'minor seventh chord',
      'minor 7 chord',
      'min seven',
      'min 7',
      'min7'
    ]
  },
  {
    id: 'minMaj7',
    name: 'Minor Major Seventh',
    shortLabel: 'Minor major 7th',
    stack: [0, 3, 7, 11],
    aliases: [
      'minor major seven',
      'minor major seventh',
      'minor major 7',
      'minor major 7th',
      'minor major seven chord',
      'minor major seventh chord',
      'min major seven',
      'min major 7',
      'minmaj7',
      'min maj 7'
    ]
  },
  {
    id: 'dim7',
    name: 'Diminished Seventh',
    shortLabel: 'Diminished 7th',
    stack: [0, 3, 6, 9],
    aliases: [
      'diminished seven',
      'diminished seventh',
      'diminished 7',
      'diminished 7th',
      'diminished seven chord',
      'diminished seventh chord',
      'diminished 7 chord',
      'dim seven',
      'dim 7',
      'dim7'
    ]
  },
  {
    id: 'dimMaj7',
    name: 'Diminished Major Seventh',
    shortLabel: 'Diminished major 7th',
    stack: [0, 3, 6, 11],
    aliases: [
      'diminished major seven',
      'diminished major seventh',
      'diminished major 7',
      'diminished major 7th',
      'diminished major seven chord',
      'diminished major seventh chord',
      'dim major seven',
      'dim major 7',
      'dimmaj7'
    ]
  },
  {
    id: 'm7b5',
    name: 'Half Diminished Seventh',
    shortLabel: 'Half diminished 7th',
    stack: [0, 3, 6, 10],
    aliases: [
      'half diminished',
      'half diminished seven',
      'half diminished seventh',
      'half diminished 7',
      'half diminished 7th',
      'half dim',
      'half dim seven',
      'half dim 7',
      'minor seven flat five',
      'minor seventh flat five',
      'minor 7 flat 5',
      'minor 7 flat five',
      'minor seven flat 5',
      'minor seventh flat 5',
      'm seven flat five',
      'm7 flat five',
      'm7b5'
    ]
  },
  {
    id: 'aug7',
    name: 'Augmented Seventh',
    shortLabel: 'Augmented 7th',
    stack: [0, 4, 8, 10],
    aliases: [
      'augmented seven',
      'augmented seventh',
      'augmented 7',
      'augmented 7th',
      'augmented seven chord',
      'augmented seventh chord',
      'augmented 7 chord',
      'aug seven',
      'aug 7',
      'aug7'
    ]
  },
  {
    id: 'augMaj7',
    name: 'Augmented Major Seventh',
    shortLabel: 'Augmented major 7th',
    stack: [0, 4, 8, 11],
    aliases: [
      'augmented major seven',
      'augmented major seventh',
      'augmented major 7',
      'augmented major 7th',
      'augmented major seven chord',
      'augmented major seventh chord',
      'aug major seven',
      'aug major 7',
      'augmaj7'
    ]
  },
  {
    id: 'maj6',
    name: 'Major Sixth',
    shortLabel: 'Major 6th',
    stack: [0, 4, 7, 9],
    aliases: [
      'major six',
      'major sixth',
      'major 6',
      'major 6th',
      'major six chord',
      'major sixth chord',
      'major 6 chord',
      'six',
      'sixth',
      'six chord',
      'sixth chord',
      '6',
      '6th'
    ]
  },
  {
    id: 'm6',
    name: 'Minor Sixth',
    shortLabel: 'Minor 6th',
    stack: [0, 3, 7, 9],
    aliases: [
      'minor six',
      'minor sixth',
      'minor 6',
      'minor 6th',
      'minor six chord',
      'minor sixth chord',
      'minor 6 chord',
      'min six',
      'min 6',
      'min6'
    ]
  }
];

export const INVERSION_LABELS = ['ROOT', '1st', '2nd', '3rd'];
