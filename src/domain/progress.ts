// Kennzahlen für den Fortschritt-Screen (SPEC.md Abschnitt 5 und 7). Reine Logik, getestet.
import { addDays, dayEnd, daysBetween, learningDayOf } from './learningDay.ts';
import { isStable } from './scheduler.ts';
import type { CardRecord, DayRecord, Word } from './types.ts';

export type WordShare = Pick<Word, 'id' | 'rank' | 'freqShare'>;

export interface BandStat {
  from: number;
  to: number;
  size: number;
  seen: number;
  stable: number;
  badge: boolean;
}

/** Spanisch → Deutsch-Karten nach Wort-ID. */
function esDeCards(cards: readonly CardRecord[]): Map<string, CardRecord> {
  return new Map(cards.filter((c) => c.direction === 'es-de' && c.introducedAt !== null).map((c) => [c.wordId, c]));
}

/** Je Band: gesehen (eingeführt), gefestigt (stability ≥ 21 Tage), Abzeichen ab Schwelle. */
export function bandStats(
  cards: readonly CardRecord[],
  words: readonly WordShare[],
  bands: ReadonlyArray<readonly [number, number]>,
  badgeThreshold: number,
): BandStat[] {
  const byWord = esDeCards(cards);
  return bands.map(([from, to]) => {
    const inBand = words.filter((w) => w.rank >= from && w.rank <= to);
    const seen = inBand.filter((w) => byWord.has(w.id)).length;
    const stable = inBand.filter((w) => {
      const c = byWord.get(w.id);
      return c !== undefined && isStable(c.fsrs);
    }).length;
    const size = to - from + 1;
    return { from, to, size, seen, stable, badge: stable >= badgeThreshold * size };
  });
}

/** Anzahl gefestigter Wörter (Spanisch → Deutsch-Karte mit stability ≥ 21 Tage). */
export function stableWordCount(cards: readonly CardRecord[]): number {
  return [...esDeCards(cards).values()].filter((c) => isStable(c.fsrs)).length;
}

/** Abdeckung = Summe freqShare aller gefestigten Wörter (SPEC.md Abschnitt 7). */
export function coverage(cards: readonly CardRecord[], words: readonly WordShare[]): number {
  const byWord = esDeCards(cards);
  return words.reduce((sum, w) => {
    const c = byWord.get(w.id);
    return c !== undefined && isStable(c.fsrs) ? sum + w.freqShare : sum;
  }, 0);
}

export interface DayValue {
  day: string;
  value: number;
}

export interface GoalForecast {
  /** forecast = Prognose da, done = alle eingeführt, too-early = noch zu wenige Lerntage, stalled = zuletzt keine neuen Wörter */
  status: 'forecast' | 'done' | 'too-early' | 'stalled';
  /** eingeführte Wörter (Spanisch → Deutsch) */
  introduced: number;
  total: number;
  /** neue Wörter pro Tag im Schnitt des Zeitfensters */
  ratePerDay: number;
  /** Lerntag, an dem voraussichtlich alle Wörter eingeführt sind (heute, wenn schon erledigt); null = noch keine Prognose */
  allIntroducedDay: string | null;
  /** Lerntag, an dem voraussichtlich alle gefestigt sind; null = noch keine Prognose */
  allStableDay: string | null;
}

/**
 * Prognose fürs Ziel bei aktuellem Lerntempo: neue Wörter pro Tag im Schnitt der letzten `windowDays`
 * Lerntage (Tage ohne Lernen zählen mit), höchstens seit dem ersten eingeführten Wort.
 * „Alle gefestigt“ = alle eingeführt + `stableAfterDays` (Annahme, siehe config/progress.ts).
 */
export function goalForecast(
  cards: readonly CardRecord[],
  total: number,
  today: string,
  opts: { windowDays: number; minDays: number; stableAfterDays: number },
): GoalForecast {
  const introDays = [...esDeCards(cards).values()].map((c) => learningDayOf(c.introducedAt!));
  const introduced = introDays.length;
  const firstDay = introDays.reduce<string | null>((min, d) => (min === null || d < min ? d : min), null);
  const none = { introduced, total, ratePerDay: 0, allIntroducedDay: null, allStableDay: null };
  if (introduced >= total) {
    return { ...none, status: 'done', allIntroducedDay: today, allStableDay: addDays(today, opts.stableAfterDays) };
  }
  if (!firstDay) return { ...none, status: 'too-early' };
  const activeDays = daysBetween(firstDay, today) + 1;
  if (activeDays < opts.minDays) return { ...none, status: 'too-early' };
  const window = Math.min(opts.windowDays, activeDays);
  const from = addDays(today, -(window - 1));
  const recent = introDays.filter((d) => d >= from && d <= today).length;
  const ratePerDay = recent / window;
  if (ratePerDay <= 0) return { ...none, status: 'stalled' };
  const allIntroducedDay = addDays(today, Math.ceil((total - introduced) / ratePerDay));
  return {
    status: 'forecast',
    introduced,
    total,
    ratePerDay,
    allIntroducedDay,
    allStableDay: addDays(allIntroducedDay, opts.stableAfterDays),
  };
}

/** Bewertungen pro Lerntag für die letzten n Lerntage bis einschließlich heute (fehlende Tage = 0). */
export function reviewHistory(days: readonly DayRecord[], today: string, n: number): DayValue[] {
  const byDay = new Map(days.map((d) => [d.day, d]));
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - n + 1);
    const d = byDay.get(day);
    return { day, value: d ? d.newDone + d.reverseDone + d.reviewsDone : 0 };
  });
}

/** Fällige Karten je Lerntag für heute und die folgenden Tage. Überfällige zählen zu heute. */
export function dueForecast(cards: readonly CardRecord[], today: string, n: number): DayValue[] {
  const result = Array.from({ length: n }, (_, i) => ({ day: addDays(today, i), value: 0 }));
  const lastEnd = dayEnd(addDays(today, n - 1)).getTime();
  for (const c of cards) {
    if (c.introducedAt === null) continue;
    const due = new Date(c.fsrs.due);
    if (due.getTime() >= lastEnd) continue;
    const day = learningDayOf(due);
    const idx = day <= today ? 0 : result.findIndex((r) => r.day === day);
    if (idx >= 0) result[idx]!.value += 1;
  }
  return result;
}
