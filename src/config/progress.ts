// Konstanten für den Fortschritt-Screen (SPEC.md Abschnitt 5 und 7).

/** Fortschrittsbänder nach Rang (einschließlich). */
export const BANDS: ReadonlyArray<readonly [number, number]> = [
  [1, 100],
  [101, 250],
  [251, 500],
  [501, 1000],
  [1001, 1500],
];

/** Abzeichen, sobald dieser Anteil eines Bands gefestigt ist. */
export const BADGE_THRESHOLD = 0.9;

/** Verlauf: so viele Lerntage rückwirkend (inklusive heute). */
export const HISTORY_DAYS = 30;

/** Vorschau: so viele Lerntage ab heute. */
export const FORECAST_DAYS = 7;

/** Prognose „Ziel erreicht“: Lerntempo = neue Wörter pro Tag im Schnitt der letzten so vielen Lerntage. */
export const GOAL_RATE_WINDOW_DAYS = 14;

/** Prognose erst ab so vielen Lerntagen seit dem ersten Wort (sonst zu wackelig). */
export const GOAL_MIN_DAYS = 3;

/**
 * Annahme: Ein Wort ist etwa so viele Tage nach dem Kennenlernen gefestigt (Stabilität ≥ 21 Tage
 * nach einigen erfolgreichen Wiederholungen). Später an echte Daten anpassbar.
 */
export const STABLE_AFTER_DAYS = 45;
