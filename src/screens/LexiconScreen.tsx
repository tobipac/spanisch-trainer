import { useCallback, useEffect, useMemo, useState } from 'react';
import { speak, stopSpeaking } from '../audio/speech.ts';
import { WordDetails, withArticle } from '../components/WordDetails.tsx';
import { WORDS } from '../data/words.ts';
import { db } from '../db/database.ts';
import { loadSettings } from '../db/repository.ts';
import { buildLexicon, learnStatus, searchLexicon, type LearnStatus } from '../domain/lexicon.ts';
import type { CardRecord, Settings, Word } from '../domain/types.ts';

const STATUS_TEXT: Record<LearnStatus, string> = {
  new: 'noch nicht gelernt',
  learning: 'wird gelernt',
  stable: 'gefestigt',
};

/** Lexikon: Wörter nachschlagen. Liest nur – Karten, Bewertungen und Tagesziel bleiben unberührt. */
export function LexiconScreen() {
  const index = useMemo(() => buildLexicon(WORDS), []);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Word | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [cards, setCards] = useState<CardRecord[]>([]);

  useEffect(() => {
    void loadSettings(db).then(setSettings);
    void db.cards.toArray().then(setCards);
    return stopSpeaking;
  }, []);

  const hits = useMemo(() => searchLexicon(index, query), [index, query]);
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
      <input
        type="search"
        inputMode="search"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder="Spanisch oder Deutsch, z. B. tengo"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="min-h-12 rounded-2xl bg-neutral-100 px-4 text-base outline-none placeholder:text-neutral-500 focus:ring-2 focus:ring-accent dark:bg-neutral-900"
        aria-label="Wort suchen"
      />
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {query.trim() === '' ? (
          <p className="px-1 pt-2 text-sm text-neutral-500">
            Alle 1.500 Wörter – auch gebeugte Formen wie „tengo“ oder „buena“ führen zum Grundwort. Nachschlagen ändert
            nichts an deinem Lernplan.
          </p>
        ) : hits.length === 0 ? (
          <p className="px-1 pt-2 text-sm text-neutral-500">Kein Treffer unter den 1.500 häufigsten Wörtern.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-200 rounded-2xl bg-neutral-100 dark:divide-neutral-800 dark:bg-neutral-900">
            {hits.map((h) => (
              <li key={h.word.id}>
                <button
                  type="button"
                  onClick={() => setSelected(h.word)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left active:bg-neutral-200 dark:active:bg-neutral-800"
                >
                  <span className="min-w-0">
                    <strong>{withArticle(h.word)}</strong>
                    <span className="text-neutral-600 dark:text-neutral-400"> – {h.word.de}</span>
                    {h.viaForm && <span className="block text-xs text-neutral-500">„{h.viaForm}“ ist eine Form davon</span>}
                  </span>
                  <span className="shrink-0 text-xs text-neutral-400">#{h.word.rank}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
