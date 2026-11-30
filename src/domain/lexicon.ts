// Lexikon: Wörter nachschlagen – nur lesen, ohne Einfluss aufs Lernen. Reine Logik, getestet.
// Sucht Spanisch (auch gebeugte Formen wie „tengo“ → tener) und Deutsch, ohne Akzente und Groß-/Kleinschreibung.
import { isStable } from './scheduler.ts';
import type { CardRecord, Word } from './types.ts';

/** klein, ohne Akzente/Tilden (niño → nino), getrimmt */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const DE_LEADING = /^(der|die|das|ein|eine|einen|sich|zu)\s+/;

/** Deutsche Suchbegriffe: Bedeutungen getrennt an , ; /, ohne Klammern und ohne führenden Artikel. */
function germanKeys(w: Word): string[] {
  const parts = [w.de, ...(w.deAlt ?? [])]
    .flatMap((s) => s.split(/[,;/]/))
    .map((s) => fold(s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ')))
    .filter(Boolean);
  return [...new Set(parts.flatMap((p) => [p, p.replace(DE_LEADING, '')]))];
}

interface Entry {
  word: Word;
  es: string[];
  /** gebeugte Formen: gefaltet → Original */
  forms: Map<string, string>;
  de: string[];
}

export type LexiconIndex = Entry[];

export function buildLexicon(words: readonly Word[]): LexiconIndex {
  return words.map((word) => {
    const f = word.forms;
    const forms = new Map<string, string>();
    for (const form of [...(f?.present ?? []), ...(f?.gender4 ?? []), ...(f?.heard ?? []), ...(f?.plural ? [f.plural] : [])]) {
      if (fold(form) !== fold(word.es)) forms.set(fold(form), form);
    }
    return {
      word,
      es: [fold(word.es), ...(word.article ? [fold(`${word.article} ${word.es}`)] : [])],
      forms,
      de: germanKeys(word),
    };
  });
}

export interface LexiconHit {
  word: Word;
  /** gefunden über eine gebeugte Form (z. B. „tengo“) */
  viaForm?: string;
  score: number;
}

/**
 * Treffer, beste zuerst (bei Gleichstand: häufigeres Wort zuerst).
 * Spanisch exakt > Form exakt > Deutsch exakt > Spanisch beginnt mit > Deutsch beginnt mit > Form beginnt mit > enthält.
 */
export function searchLexicon(index: LexiconIndex, query: string, limit = 30): LexiconHit[] {
  const q = fold(query);
  if (!q) return [];
  const hits: LexiconHit[] = [];
  for (const e of index) {
    let score = 0;
    let viaForm: string | undefined;
    const take = (s: number, form?: string) => {
      if (s > score) {
        score = s;
        viaForm = form;
      }
    };
    for (const k of e.es) {
      if (k === q) take(100);
      else if (k.startsWith(q)) take(60);
      else if (k.includes(q)) take(30);
    }
    const exactForm = e.forms.get(q);
    if (exactForm) take(90, exactForm);
    else if (q.length >= 3) {
      for (const [k, original] of e.forms) if (k.startsWith(q)) take(40, original);
    }
    for (const k of e.de) {
      if (k === q) take(80);
      else if (k.startsWith(q)) take(50);
      else if (q.length >= 3 && k.includes(q)) take(20);
    }
    if (score > 0) hits.push({ word: e.word, viaForm, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.word.rank - b.word.rank).slice(0, limit);
}

export type LearnStatus = 'new' | 'learning' | 'stable';

/** Lernstand eines Wortes (Spanisch → Deutsch-Karte) – nur zum Anzeigen im Lexikon. */
export function learnStatus(wordId: string, cards: readonly CardRecord[]): LearnStatus {
  const c = cards.find((x) => x.wordId === wordId && x.direction === 'es-de');
  if (!c || c.introducedAt === null) return 'new';
  return isStable(c.fsrs) ? 'stable' : 'learning';
}

// ---------- Alphabetische Liste (Standardansicht wie die Kontakte-App) ----------

/** Buchstabenleiste: spanisches Alphabet, Ñ zwischen N und O. */
export const INDEX_LETTERS = [...'ABCDEFGHIJKLMN', 'Ñ', ...'OPQRSTUVWXYZ'] as const;

const collator = new Intl.Collator('es', { sensitivity: 'base' });

/** Anfangsbuchstabe für den Abschnitt: ohne Akzente, aber Ñ bleibt Ñ (eigener Buchstabe im Spanischen). */
export function sectionLetter(es: string): string {
  const first = es.trim().normalize('NFC').charAt(0).toUpperCase();
  if (first === 'Ñ') return 'Ñ';
  const plain = first.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /^[A-Z]$/.test(plain) ? plain : '#';
}

export interface LexiconSection {
  letter: string;
  words: Word[];
}

/** Alle Wörter alphabetisch (spanische Sortierung, ohne Artikel), in Abschnitten nach Anfangsbuchstabe. */
export function alphabetSections(words: readonly Word[]): LexiconSection[] {
  const sorted = [...words].sort((a, b) => collator.compare(a.es, b.es) || a.rank - b.rank);
  const sections: LexiconSection[] = [];
  for (const w of sorted) {
    const letter = sectionLetter(w.es);
    const last = sections.at(-1);
    if (last?.letter === letter) last.words.push(w);
    else sections.push({ letter, words: [w] });
  }
  const order = (l: string) => (l === '#' ? INDEX_LETTERS.length : INDEX_LETTERS.indexOf(l as (typeof INDEX_LETTERS)[number]));
  return sections.sort((a, b) => order(a.letter) - order(b.letter));
}

/** Buchstabe der Leiste unter dem Finger (y relativ zur Leiste), begrenzt auf den ersten/letzten. */
export function letterAtPosition(y: number, height: number, letters: readonly string[] = INDEX_LETTERS): string {
  const i = Math.floor((y / Math.max(height, 1)) * letters.length);
  return letters[Math.min(letters.length - 1, Math.max(0, i))]!;
}

/** Ziel-Abschnitt für einen Buchstaben: der Abschnitt selbst oder der nächste vorhandene danach. */
export function sectionForLetter(letter: string, available: readonly string[]): string | undefined {
  const start = INDEX_LETTERS.indexOf(letter as (typeof INDEX_LETTERS)[number]);
  for (let i = Math.max(0, start); i < INDEX_LETTERS.length; i++) {
    if (available.includes(INDEX_LETTERS[i]!)) return INDEX_LETTERS[i];
  }
  return available.at(-1);
}
