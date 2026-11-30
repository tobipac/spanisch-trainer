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
