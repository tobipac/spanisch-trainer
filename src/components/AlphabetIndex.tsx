import { useRef } from 'react';
import { hapticTick } from '../app/haptics.ts';
import { INDEX_LETTERS, letterAtPosition } from '../domain/lexicon.ts';

interface Props {
  /** springt zum Abschnitt dieses Buchstabens */
  onLetter: (letter: string) => void;
}

/**
 * Buchstabenleiste rechts wie in der Kontakte-App: antippen oder mit dem Finger darüberziehen,
 * bei jedem neuen Buchstaben ein kurzer haptischer Tick.
 */
export function AlphabetIndex({ onLetter }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);

  const pick = (clientY: number) => {
    const rect = bar.current?.getBoundingClientRect();
    if (!rect) return;
    const letter = letterAtPosition(clientY - rect.top, rect.height);
    if (letter === last.current) return;
    last.current = letter;
    hapticTick();
    onLetter(letter);
  };

  return (
    <div
      ref={bar}
      role="navigation"
      aria-label="Zum Buchstaben springen"
      className="absolute inset-y-1 right-0 z-20 flex w-7 touch-none select-none flex-col items-center justify-between py-1 text-[11px] font-semibold text-accent-ink"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = null;
        pick(e.clientY);
      }}
      onPointerMove={(e) => e.buttons > 0 && pick(e.clientY)}
      onPointerUp={() => (last.current = null)}
      onPointerCancel={() => (last.current = null)}
    >
      {INDEX_LETTERS.map((l) => (
        <span key={l} className="leading-none">
          {l}
        </span>
      ))}
    </div>
  );
}
