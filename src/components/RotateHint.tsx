/**
 * Querformat wird nicht unterstützt: iOS ignoriert die Ausrichtung im Manifest (orientation: portrait)
 * und kennt keine Sperre per Script. Deshalb deckt dieser Hinweis die App im Querformat auf dem
 * Telefon ab (sichtbar nur per CSS, .rotate-hint in index.css).
 */
export function RotateHint() {
  return (
    <div className="rotate-hint fixed inset-0 z-50 flex-col items-center justify-center gap-4 bg-white p-8 text-center dark:bg-black" role="alert">
      <svg viewBox="0 0 24 24" className="size-12 text-accent-ink" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <path d="M11 18h2" strokeLinecap="round" />
      </svg>
      <p className="text-lg font-semibold">Bitte ins Hochformat drehen</p>
      <p className="text-sm text-neutral-500">Die App ist für das Hochformat gemacht.</p>
    </div>
  );
}
