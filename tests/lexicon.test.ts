import { describe, expect, it } from 'vitest';
import { WORDS } from '../src/data/words.ts';
import {
  alphabetSections,
  buildLexicon,
  fold,
  INDEX_LETTERS,
  learnStatus,
  letterAtPosition,
  searchLexicon,
  sectionForLetter,
  sectionLetter,
} from '../src/domain/lexicon.ts';
import { at, reviewCard } from './helpers.ts';

const index = buildLexicon(WORDS);
const top = (q: string) => searchLexicon(index, q)[0];

describe('Lexikon', () => {
  it('ohne Akzente und Groß-/Kleinschreibung', () => {
    expect(fold('Niño ¿Dónde?')).toBe('nino ¿donde?');
    expect(top('nino')?.word.es).toBe('niño');
    expect(top('DONDE')?.word.es).toBe('dónde');
  });

  it('findet das Grundwort über gebeugte Formen (wie bei Dreaming Spanish gehört)', () => {
    const tengo = top('tengo');
    expect(tengo?.word.es).toBe('tener');
    expect(tengo?.viaForm).toBe('tengo');
    expect(top('buena')?.word.es).toBe('bueno');
    expect(top('veces')?.word.es).toBe('vez');
  });

  it('findet über Deutsch, auch ohne Artikel', () => {
    expect(searchLexicon(index, 'Haus').map((h) => h.word.es)).toContain('casa');
    expect(top('der Hund')?.word.es).toBe('perro');
    expect(top('hund')?.word.es).toBe('perro');
  });

  it('Spanisch mit Artikel und Präfixe; leere Suche ohne Treffer', () => {
    expect(top('la casa')?.word.es).toBe('casa');
    expect(searchLexicon(index, 'hab').map((h) => h.word.es)).toContain('hablar');
    expect(searchLexicon(index, '   ')).toEqual([]);
  });

  it('häufigere Wörter zuerst bei gleich gutem Treffer, höchstens 30', () => {
    const hits = searchLexicon(index, 'a');
    expect(hits.length).toBeLessThanOrEqual(30);
    expect(hits[0]?.word.es).toBe('a');
  });

  it('Lernstand nur zum Anzeigen: neu, wird gelernt, gefestigt', () => {
    expect(learnStatus('w0001', [])).toBe('new');
    expect(learnStatus('w0001', [reviewCard('w0001', at(2026, 12, 5), { stability: 3 })])).toBe('learning');
    expect(learnStatus('w0001', [reviewCard('w0001', at(2026, 12, 5), { stability: 30 })])).toBe('stable');
  });
});

describe('Alphabetische Liste', () => {
  const sections = alphabetSections(WORDS);
  const letters = sections.map((s) => s.letter);

  it('alle Wörter in Abschnitten, spanisch sortiert, Ñ nach N', () => {
    expect(sections.reduce((n, s) => n + s.words.length, 0)).toBe(WORDS.length);
    expect(letters[0]).toBe('A');
    if (letters.includes('Ñ')) expect(letters.indexOf('Ñ')).toBe(letters.indexOf('N') + 1);
    const a = sections.find((s) => s.letter === 'A')!.words.map((w) => w.es);
    expect(a.indexOf('a')).toBeLessThan(a.indexOf('año'));
    expect(sectionLetter('último')).toBe('U');
    expect(sectionLetter('ñoño')).toBe('Ñ');
  });

  it('Buchstabe unter dem Finger und Sprung zum nächsten vorhandenen Abschnitt', () => {
    expect(letterAtPosition(0, 270)).toBe('A');
    expect(letterAtPosition(269, 270)).toBe('Z');
    expect(letterAtPosition(-50, 270)).toBe('A');
    expect(letterAtPosition(999, 270)).toBe('Z');
    expect(sectionForLetter('B', ['A', 'C'])).toBe('C');
    expect(sectionForLetter('Z', ['A', 'C'])).toBe('C');
    expect(INDEX_LETTERS.indexOf('Ñ')).toBe(INDEX_LETTERS.indexOf('N') + 1);
  });
});
