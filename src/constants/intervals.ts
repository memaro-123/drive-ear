import { Interval } from '../types';

export const INTERVALS: Interval[] = [
  {
    id: 'm2',
    name: 'Minor Second',
    semitones: 1,
    aliases: ['minor second', 'minor 2nd', 'minor two', 'half step', 'half']
  },
  {
    id: 'M2',
    name: 'Major Second',
    semitones: 2,
    aliases: ['major second', 'major 2nd', 'major two', 'whole step', 'whole']
  },
  {
    id: 'm3',
    name: 'Minor Third',
    semitones: 3,
    aliases: ['minor third', 'minor 3rd', 'minor three', 'flat three', 'flat 3', 'mine or third']
  },
  {
    id: 'M3',
    name: 'Major Third',
    semitones: 4,
    aliases: ['major third', 'major 3rd', 'major three', 'third', 'three']
  },
  {
    id: 'P4',
    name: 'Perfect Fourth',
    semitones: 5,
    aliases: ['perfect fourth', 'perfect 4th', 'fourth', 'four', 'forth']
  },
  {
    id: 'TT',
    name: 'Tritone',
    semitones: 6,
    aliases: ['tritone', 'try tone', 'tri tone', 'diminished fifth', 'augmented fourth', 'flat five']
  },
  {
    id: 'P5',
    name: 'Perfect Fifth',
    semitones: 7,
    aliases: ['perfect fifth', 'perfect 5th', 'fifth', 'five']
  },
  {
    id: 'm6',
    name: 'Minor Sixth',
    semitones: 8,
    aliases: ['minor sixth', 'minor 6th', 'minor six', 'flat six']
  },
  {
    id: 'M6',
    name: 'Major Sixth',
    semitones: 9,
    aliases: ['major sixth', 'major 6th', 'major six', 'six']
  },
  {
    id: 'm7',
    name: 'Minor Seventh',
    semitones: 10,
    aliases: ['minor seventh', 'minor 7th', 'minor seven', 'flat seven']
  },
  {
    id: 'M7',
    name: 'Major Seventh',
    semitones: 11,
    aliases: ['major seventh', 'major 7th', 'major seven']
  },
  {
    id: 'P8',
    name: 'Octave',
    semitones: 12,
    aliases: ['octave', 'perfect octave', 'eight']
  }
];
