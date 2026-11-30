import { ARTICLE_LEMMAS, POS_LABELS } from '../config/labels.ts';
import { highlightForm, verbTags } from '../domain/forms.ts';
import type { Word } from '../domain/types.ts';
import { FormsBlock } from './FormsBlock.tsx';
import { ProblemIcon } from './ProblemIcon.tsx';
import { SpeakerButton } from './SpeakerButton.tsx';

export const withArticle = (w: Word) => (w.article ? `${w.article} ${w.es}` : w.es);
const posLabel = (w: Word) => (w.pos === 'det' && ARTICLE_LEMMAS.includes(w.es) ? 'Artikel' : POS_LABELS[w.pos]);

const chip = 'rounded-full px-2.5 py-1 text-xs font-semibold';

interface Props {
  word: Word;
  onSpeak: (text: string) => void;
  /** Problemkarte (≥ 8 × „Nochmal“): kleines Symbol */
  problem?: boolean;
}

/** Inhalt der Kartenrückseite – auch im Lexikon: Wort, Übersetzung, Etiketten, Beispielsatz, Formen, Hinweis. */
export function WordDetails({ word, onSpeak, problem = false }: Props) {
  const spanish = withArticle(word);
  const hl = highlightForm(word, word.exampleEs);
  const verb = verbTags(word);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-4xl font-bold leading-tight tracking-tight">{spanish}</p>
          <SpeakerButton onPress={() => onSpeak(word.es)} />
        </div>
        <p className="text-xl leading-snug text-neutral-700 dark:text-neutral-300">{word.de}</p>
        {word.deAlt && word.deAlt.length > 0 && (
          <p className="text-base text-neutral-600 dark:text-neutral-400">auch: {word.deAlt.join('; ')}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className={`${chip} bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300`}>{posLabel(word)}</span>
          {problem && <ProblemIcon />}
          {verb.map((l) => (
            <span
              key={l.text}
              className={`${chip} ${l.accent ? 'bg-accent/10 text-accent-ink dark:bg-accent-ink/15' : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'}`}
            >
              {l.text}
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="rounded-2xl bg-neutral-50 p-4 text-left active:bg-neutral-100 dark:bg-neutral-800/60 dark:active:bg-neutral-800"
        onClick={(e) => {
          e.stopPropagation();
          onSpeak(word.exampleEs);
        }}
        aria-label="Beispielsatz anhören"
      >
        <p className="text-[17px] font-semibold leading-snug">
          {hl ? (
            <>
              {hl.before}
              <strong className="font-bold text-accent-ink">{hl.match}</strong>
              {hl.after}
            </>
          ) : (
            word.exampleEs
          )}
        </p>
        <p className="mt-1.5 text-[15px] text-neutral-600 dark:text-neutral-400">{word.exampleDe}</p>
      </button>

      <FormsBlock word={word} sentenceForm={hl?.match} onSpeak={onSpeak} />

      {word.note && (
        <div className="flex gap-2.5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0 text-neutral-400">
            <path d="M9 18h6" />
            <path d="M10 21h4" />
            <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
          </svg>
          <p>{word.note}</p>
        </div>
      )}
    </div>
  );
}
