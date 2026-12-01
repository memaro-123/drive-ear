import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { CustomChord } from '../types';

const FILE_NAME = 'custom_chords.json';

let cache: CustomChord[] | null = null;

export async function loadCustomChords(): Promise<CustomChord[]> {
  if (cache) return cache;
  try {
    let loaded: CustomChord[] = [];
    if (Platform.OS === 'web') {
      const raw = window.localStorage.getItem(FILE_NAME);
      loaded = raw ? (JSON.parse(raw) as CustomChord[]) : [];
    } else {
      const file = new File(Paths.document, FILE_NAME);
      if (file.exists) {
        loaded = JSON.parse(await file.text()) as CustomChord[];
      }
    }
    // Migration: old format stored absolute MIDI notes under `notes`
    // → convert to offsets relative to the lowest note.
    cache = loaded.map((c: any) => {
      if (Array.isArray(c.offsets)) return c as CustomChord;
      const notes: number[] = Array.isArray(c.notes) ? c.notes : [];
      const min = notes.length ? Math.min(...notes) : 0;
      return {
        ...c,
        offsets: [0, ...notes.filter((n: number) => n > min).map((n: number) => n - min)].sort((a, b) => a - b)
      };
    });
  } catch (e) {
    console.warn('Custom chord load failed:', e);
    cache = [];
  }
  return cache;
}

export function saveCustomChords(list: CustomChord[]): void {
  cache = list;
  const persist = async () => {
    try {
      if (Platform.OS === 'web') {
        window.localStorage.setItem(FILE_NAME, JSON.stringify(list));
      } else {
        const file = new File(Paths.document, FILE_NAME);
        file.create({ overwrite: true, intermediates: true });
        file.write(JSON.stringify(list));
      }
    } catch (e) {
      console.warn('Custom chord save failed:', e);
    }
  };
  void persist();
}
