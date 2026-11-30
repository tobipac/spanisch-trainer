import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { INDEX_LETTERS, letterAtPosition } from '../domain/lexicon.ts';

interface Props {
  /** Buchstaben, zu denen es Wörter gibt (die übrigen werden blasser gezeigt) */
  available: readonly string[];
  /** aktueller Abschnitt der Liste – Ausgangspunkt für die Pfeiltasten (wird nicht farbig hervorgehoben) */
  active: string | undefined;
  /** springt zum Abschnitt dieses Buchstabens */
  onLetter: (letter: string) => void;
}

/** Tastatur hat kein „Loslassen“: Lupe nach so vielen ms ausblenden */
const KEYBOARD_BUBBLE_MS = 600;

/**
 * Buchstabenleiste rechts wie in der Kontakte-App: antippen oder darüberziehen springt sofort; der
 * aktive Buchstabe ist größer und in Akzentfarbe, links daneben erscheint eine Lupe mit dem Buchstaben.
 * Der Tippbereich ist breiter als die sichtbare Leiste. Bedienbar per Touch, Maus und Tastatur.
 */
export function AlphabetIndex({ available, active, onLetter }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const [scrub, setScrub] = useState<{ letter: string; y: number } | null>(null);
  const [bubble, setBubble] = useState<{ letter: string; y: number } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrubbing = useRef(false);
  const lastLetter = useRef<string | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  /** Buchstabe unter dem Finger; y für die Lupe relativ zur Leiste, so begrenzt, dass sie sichtbar bleibt */
  const pick = (clientY: number) => {
    const col = column.current?.getBoundingClientRect();
    const box = root.current?.getBoundingClientRect();
    if (!col || !box) return;
    const letter = letterAtPosition(clientY - col.top, col.height);
    const y = Math.min(box.height - 32, Math.max(32, clientY - box.top));
    clearTimeout(hideTimer.current);
    if (letter !== lastLetter.current) {
      lastLetter.current = letter;
      onLetter(letter); // Liste springt sofort, ohne Animation
    }
    setScrub({ letter, y });
    setBubble({ letter, y });
  };

  /** Loslassen: Lupe sofort ausblenden (Exit-Animation ~100 ms), Buchstabe sofort zurück auf normale Größe */
  const release = () => {
    scrubbing.current = false;
    lastLetter.current = null;
    clearTimeout(hideTimer.current);
    setScrub(null);
    setBubble(null);
  };

  /** Tastatur: Pfeile springen zum vorigen/nächsten Buchstaben, Pos1/Ende zum ersten/letzten */
  const onKeyDown = (e: React.KeyboardEvent) => {
    const current = INDEX_LETTERS.indexOf((active ?? 'A') as (typeof INDEX_LETTERS)[number]);
    const next =
      e.key === 'ArrowDown' ? current + 1 : e.key === 'ArrowUp' ? current - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? INDEX_LETTERS.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const letter = INDEX_LETTERS[Math.min(INDEX_LETTERS.length - 1, Math.max(0, next))]!;
    onLetter(letter);
    const span = column.current?.children[INDEX_LETTERS.indexOf(letter)]?.getBoundingClientRect();
    const box = root.current?.getBoundingClientRect();
    if (span && box) {
      setBubble({ letter, y: span.top + span.height / 2 - box.top });
      clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setBubble(null), KEYBOARD_BUBBLE_MS);
    }
  };

  /** nur während des Ziehens leicht vergrößert – sonst alle Buchstaben gleich */
  const scrubbed = scrub?.letter;

  return (
    <div
      ref={root}
      role="navigation"
      aria-label="Zum Buchstaben springen"
      tabIndex={0}
      onKeyDown={onKeyDown}
      // Rechts bis an den Bildschirmrand: um den Seitenrand der App (max(Safe Area, 1rem)) nach außen
      // versetzt, nur die Safe Area bleibt frei. Der unsichtbare Tippbereich (3rem) wächst nach links.
      style={{ right: 'calc(env(safe-area-inset-right) - max(env(safe-area-inset-right), 1rem))' }}
      className="absolute inset-y-0 z-20 flex w-12 touch-none select-none items-center justify-end outline-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        scrubbing.current = true;
        lastLetter.current = null;
        pick(e.clientY);
      }}
      onPointerMove={(e) => scrubbing.current && pick(e.clientY)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={() => scrubbing.current && release()}
    >
      <div
        ref={column}
        className={`mr-0.5 flex w-4 flex-col items-center rounded-full py-1 transition-colors duration-150 ${
          scrub ? 'bg-neutral-500/15' : 'bg-transparent'
        }`}
      >
        {INDEX_LETTERS.map((l) => (
          <span
            key={l}
            aria-hidden="true"
            // Übergang nur beim Vergrößern: beim Loslassen springt der Buchstabe sofort zurück
            className={`text-[11px] leading-[1.2] font-semibold ${l === scrubbed ? 'scale-[1.12] transition-transform duration-75' : ''} ${
              available.includes(l) ? 'text-neutral-500 dark:text-neutral-400' : 'text-neutral-500/40 dark:text-neutral-400/35'
            }`}
          >
            {l}
          </span>
        ))}
      </div>

      <AnimatePresence>
        {bubble && (
          <motion.div
            key="bubble"
            aria-live="polite"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.82 }}
            animate={{ opacity: 1, scale: 1, top: bubble.y - 32 }}
            exit={
              reduceMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : { opacity: 0, scale: 0.9, transition: { duration: 0.1, ease: 'easeOut' } }
            }
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 520, damping: 34, mass: 0.6, top: { duration: 0 } }
            }
            className="pointer-events-none absolute right-14 flex size-16 items-center justify-center rounded-full bg-white/75 text-2xl font-bold text-accent-ink shadow-[0_4px_16px_rgb(0_0_0/0.18)] backdrop-blur-md dark:bg-neutral-800/75"
          >
            {bubble.letter}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
