import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipUrl, fnv1a32 } from '../src/audio/clips.ts';
import { clipPlaybackRate, PROBE_TEXT } from '../src/config/audio.ts';
import { DEFAULT_SPEECH_RATE } from '../src/config/learning.ts';
import manifest from '../src/data/audio.json';
import type { Word } from '../src/domain/types.ts';

const wordsDir = new URL('../data/words/', import.meta.url);
const words: Word[] = readdirSync(wordsDir)
  .filter((f) => /^words-\d{4}-\d{4}\.json$/.test(f))
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, wordsDir), 'utf-8')) as Word[]);

describe('Audio-Clips', () => {
  it('Hash wie in scripts/build-audio.py (FNV-1a 32 bit, NFC)', () => {
    expect(fnv1a32('el perro')).toBe('27956ac4');
    expect(fnv1a32('¿Dónde estás?')).toBe('29dcc3cb');
    expect(fnv1a32('Dónde')).toBe(fnv1a32('Dónde')); // zerlegter Akzent → gleich
  });

  it('jeder Text, den die App vorliest, hat einen Clip (sonst: scripts/build-audio.py ausführen)', () => {
    const missing: string[] = [];
    const need = (t: string) => clipUrl(t) === null && missing.push(t);
    need(PROBE_TEXT);
    for (const w of words) {
      need(w.es);
      if (w.article) need(`${w.article} ${w.es}`);
      need(w.exampleEs);
      w.forms?.heard?.forEach(need);
    }
    expect(missing).toEqual([]);
  });

  it('jede Datei der Liste liegt in public/audio', () => {
    const missing = manifest.clips.filter((h) => !existsSync(new URL(`../public/audio/${h}.mp3`, import.meta.url)));
    expect(missing).toEqual([]);
    expect(clipUrl('el perro')).toBe('/audio/27956ac4.mp3');
    expect(clipUrl('ein Text ohne Clip')).toBeNull();
  });

  it('Sprechtempo wirkt relativ: Standard = 1,0-fach', () => {
    expect(clipPlaybackRate(DEFAULT_SPEECH_RATE)).toBe(1);
    expect(clipPlaybackRate(0.7)).toBeLessThan(1);
    expect(clipPlaybackRate(1.1)).toBeGreaterThan(1);
  });
});
