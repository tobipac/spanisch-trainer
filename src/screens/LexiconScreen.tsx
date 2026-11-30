import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { speak, stopSpeaking } from '../audio/speech.ts';
import { AlphabetIndex } from '../components/AlphabetIndex.tsx';
import { WordDetails, withArticle } from '../components/WordDetails.tsx';
import { WORDS } from '../data/words.ts';
import { db } from '../db/database.ts';
import { loadSettings } from '../db/repository.ts';
import {
  alphabetSections,
  buildLexicon,
  learnStatus,
  searchLexicon,
  sectionForLetter,
  type LearnStatus,
} from '../domain/lexicon.ts';
import type { CardRecord, Settings, Word } from '../domain/types.ts';

const STATUS_TEXT: Record<LearnStatus, string> = {
  new: 'noch nicht gelernt',
  learning: 'wird gelernt',
  stable: 'gefestigt',
};

/** Gruppe zusammenhängender Zeilen: halber Radius des Suchfelds (rounded-lg zu rounded-2xl). */
const GROUP = 'overflow-hidden rounded-lg bg-neutral-100 dark:bg-neutral-900';
/** Trennlinie über jeder Zeile außer der ersten, eingerückt bis zum Textanfang (pl-4). */
const rowClass = (i: number) =>
  i === 0 ? '' : "relative before:absolute before:left-4 before:right-0 before:top-0 before:h-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800";

/** Eine Zeile der Liste: Wort mit Artikel, Übersetzung, ggf. gefundene Form, Rang. */
function WordRow({
  word,
  viaForm,
  onSelect,
  indexBeside = false,
}: {
  word: Word;
  viaForm?: string;
  onSelect: (w: Word) => void;
  /** Buchstabenleiste daneben: Rangzahl etwas einrücken, damit sie nicht unter dem Tippbereich liegt */
  indexBeside?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(word)}
      className={`flex min-h-12 w-full items-center justify-between gap-3 py-2.5 pl-4 text-left active:bg-neutral-200 dark:active:bg-neutral-800 ${
        indexBeside ? 'pr-7' : 'pr-4'
      }`}
    >
      <span className="min-w-0">
        <strong>{withArticle(word)}</strong>
        <span className="text-neutral-600 dark:text-neutral-400"> – {word.de}</span>
        {viaForm && <span className="block text-xs text-neutral-500">„{viaForm}“ ist eine Form davon</span>}
      </span>
      <span className="shrink-0 text-[0.625rem] tabular-nums text-neutral-400 dark:text-neutral-500">#{word.rank}</span>
    </button>
  );
}

/** Lexikon: Wörter nachschlagen. Liest nur – Karten, Bewertungen und Tagesziel bleiben unberührt. */
export function LexiconScreen() {
  const index = useMemo(() => buildLexicon(WORDS), []);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Word | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [cards, setCards] = useState<CardRecord[]>([]);
  const sections = useMemo(() => alphabetSections(WORDS), []);
  const listRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  /** Scrollstand der Liste, damit „Zurück“ aus der Detailansicht an derselben Stelle landet */
  const savedScroll = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  /** Abschnitt, der gerade oben in der Liste steht (für die Hervorhebung in der Leiste) */
  const [activeLetter, setActiveLetter] = useState<string | undefined>(sections[0]?.letter);
  const scrollFrame = useRef(0);
  const sectionLetters = useMemo(() => sections.map((x) => x.letter), [sections]);

  useEffect(() => {
    void loadSettings(db).then(setSettings);
    void db.cards.toArray().then(setCards);
    return stopSpeaking;
  }, []);

  const hits = useMemo(() => searchLexicon(index, query), [index, query]);

  useLayoutEffect(() => {
    if (!selected && listRef.current) listRef.current.scrollTop = savedScroll.current;
  }, [selected, query]);

  /** Beim normalen Scrollen den aktiven Buchstaben mitführen (einmal pro Frame). */
  const onListScroll = () => {
    cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      const top = listRef.current?.scrollTop ?? 0;
      let current = sectionLetters[0];
      for (const l of sectionLetters) {
        const el = sectionRefs.current.get(l);
        if (el && el.offsetTop <= top + 1) current = l;
        else if (el) break;
      }
      setActiveLetter(current);
    });
  };

  const select = (w: Word) => {
    savedScroll.current = listRef.current?.scrollTop ?? 0;
    setSelected(w);
  };

  const jumpTo = (letter: string) => {
    const target = sectionForLetter(letter, sectionLetters);
    const el = target ? sectionRefs.current.get(target) : undefined;
    if (el && listRef.current) listRef.current.scrollTop = el.offsetTop;
  };
  const say = useCallback(
    (text: string) => settings && speak(text, { rate: settings.speechRate, voiceURI: settings.voiceURI }),
    [settings],
  );

  if (selected) {
    return (
      <div className="flex h-full flex-col gap-3 overflow-y-auto pb-4">
        <header className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setSelected(null);
            }}
            className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-accent-ink active:bg-neutral-100 dark:active:bg-neutral-900"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            Lexikon
          </button>
          <span className="ml-auto text-xs text-neutral-500">
            Rang {selected.rank} · {STATUS_TEXT[learnStatus(selected.id, cards)]}
          </span>
        </header>
        <div className="rounded-3xl border border-neutral-200 bg-white px-[22px] py-6 dark:border-neutral-800 dark:bg-neutral-900">
          <WordDetails word={selected} onSpeak={say} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <header className="pt-2">
        <h1 className="text-3xl font-bold tracking-tight">Lexikon</h1>
      </header>
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-neutral-500"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          ref={searchRef}
          type="text"
          inputMode="search"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Spanisch oder Deutsch, z. B. tengo"
          value={query}
          onChange={(e) => {
            savedScroll.current = 0;
            setQuery(e.target.value);
          }}
          className="min-h-12 w-full rounded-2xl bg-neutral-100 py-2 pl-11 pr-12 text-base outline-none placeholder:text-neutral-500 focus:ring-2 focus:ring-accent dark:bg-neutral-900"
          aria-label="Wort suchen"
        />
        {query !== '' && (
          <button
            type="button"
            onClick={() => {
              savedScroll.current = 0;
              setQuery('');
              searchRef.current?.focus();
            }}
            aria-label="Suche löschen"
            className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-neutral-400 text-white dark:bg-neutral-600">
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </span>
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          onScroll={query.trim() === '' ? onListScroll : undefined}
          // Leiste sitzt im Seitenrand; die Liste gibt nur einen schmalen Rand ab
          className={`relative h-full overflow-y-auto pb-2 ${query.trim() === '' ? 'mr-1' : ''}`}
        >
          {query.trim() === '' ? (
            <div className="flex flex-col">
              {sections.map((sec) => (
                <section
                  key={sec.letter}
                  className="pb-3"
                  ref={(el) => {
                    if (el) sectionRefs.current.set(sec.letter, el);
                  }}
                >
                  <h2 className="sticky top-0 z-10 bg-white/95 py-1 pl-4 text-sm font-semibold text-neutral-500 backdrop-blur dark:bg-black/95">
                    {sec.letter}
                  </h2>
                  <ul className={GROUP}>
                    {sec.words.map((w, i) => (
                      <li key={w.id} className={rowClass(i)}>
                        <WordRow word={w} onSelect={select} indexBeside />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : hits.length === 0 ? (
            <p className="px-1 pt-2 text-sm text-neutral-500">Kein Treffer unter den 1.500 häufigsten Wörtern.</p>
          ) : (
            <ul className={GROUP}>
              {hits.map((h, i) => (
                <li key={h.word.id} className={rowClass(i)}>
                  <WordRow word={h.word} viaForm={h.viaForm} onSelect={select} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {query.trim() === '' && <AlphabetIndex available={sectionLetters} active={activeLetter} onLetter={jumpTo} />}
      </div>
    </div>
  );
}
