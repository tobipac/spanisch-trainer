// Welche Texte haben einen vorab gesprochenen Clip, und unter welcher Adresse? Reine Logik, getestet.
// Der Dateiname ist der FNV-1a-Hash (32 bit) des NFC-normalisierten Textes – genau wie in scripts/build-audio.py.
import { CLIP_BASE_URL } from '../config/audio.ts';
import manifest from '../data/audio.json';

const normalize = (text: string) => text.normalize('NFC').trim();

export function fnv1a32(text: string): string {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(normalize(text))) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const available = new Set<string>(manifest.clips);

/** Adresse des Clips oder null, wenn es für den Text keinen gibt. */
export function clipUrl(text: string): string | null {
  const h = fnv1a32(text);
  return available.has(h) ? `${CLIP_BASE_URL}${h}.mp3` : null;
}

export const clipVoice = { voice: manifest.voice, license: manifest.license };
