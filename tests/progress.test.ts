import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAND_COVERAGE, MAX_COVERAGE } from '../src/config/coverage.ts';
import { BADGE_THRESHOLD, BANDS } from '../src/config/progress.ts';
import { bandStats, coverage, dueForecast, goalForecast, reviewHistory, stableWordCount, type WordShare } from '../src/domain/progress.ts';
import type { DayRecord } from '../src/domain/types.ts';
import { parseRanking } from '../scripts/lib/word-checks.ts';
import { at, learningCard, queuedReverse, reviewCard } from './helpers.ts';

const W: WordShare[] = Array.from({ length: 300 }, (_, i) => ({
  id: `w${String(i + 1).padStart(4, '0')}`,
  rank: i + 1,
  freqShare: 0.001,
}));

const stable = (id: string) => reviewCard(id, at(2026, 11, 1), { stability: 30 });
const young = (id: string) => reviewCard(id, at(2026, 11, 1), { stability: 5 });

describe('Bänder', () => {
  it('gesehen und gefestigt je Band, nur Spanisch → Deutsch zählt', () => {
    const cards = [stable('w0001'), young('w0002'), stable('w0150'), reviewCard('w0003', at(2026, 11, 1), { stability: 30 }, 'de-es')];
    const s = bandStats(cards, W, BANDS, BADGE_THRESHOLD);
    expect(s[0]).toMatchObject({ from: 1, to: 100, size: 100, seen: 2, stable: 1, badge: false });
    expect(s[1]).toMatchObject({ from: 101, to: 250, size: 150, seen: 1, stable: 1 });
    expect(s[4]).toMatchObject({ size: 500, seen: 0, stable: 0 });
  });

  it('Abzeichen ab 90 % gefestigt, bezogen auf die Bandgröße', () => {
    const cards89 = Array.from({ length: 89 }, (_, i) => stable(`w${String(i + 1).padStart(4, '0')}`));
    expect(bandStats(cards89, W, BANDS, BADGE_THRESHOLD)[0]!.badge).toBe(false);
    const cards90 = [...cards89, stable('w0090')];
    expect(bandStats(cards90, W, BANDS, BADGE_THRESHOLD)[0]!.badge).toBe(true);
  });

  it('nicht eingeführte Karten (Warteschlange) zählen nicht als gesehen', () => {
    expect(bandStats([queuedReverse('w0001', at(2026, 10, 1))], W, BANDS, BADGE_THRESHOLD)[0]!.seen).toBe(0);
  });
});

describe('Abdeckung', () => {
  it('Summe freqShare der gefestigten Wörter', () => {
    const cards = [stable('w0001'), stable('w0002'), young('w0003')];
    expect(coverage(cards, W)).toBeCloseTo(0.002);
  });

  it('zählt gefestigte Wörter (nur Spanisch → Deutsch, eingeführt, stability ≥ 21 Tage)', () => {
    const cards = [stable('w0001'), stable('w0002'), young('w0003'), queuedReverse('w0004', at(2026, 10, 1))];
    expect(stableWordCount(cards)).toBe(2);
  });

  it('Abdeckungstabelle stimmt mit der Rangliste überein (sonst: npm run build:coverage)', () => {
    const rows = parseRanking(readFileSync(new URL('../data/ranking/lemma-ranking.csv', import.meta.url), 'utf-8'));
    const sum = (a: number, b: number) => rows.filter((r) => r.rank >= a && r.rank <= b).reduce((s, r) => s + r.freqShare, 0);
    expect(MAX_COVERAGE).toBeCloseTo(sum(1, 1500), 6);
    BANDS.forEach(([a, b], i) => expect(BAND_COVERAGE[i]).toBeCloseTo(sum(a, b), 6));
  });
});

describe('Verlauf und Vorschau', () => {
  const rec = (day: string, n: number): DayRecord => ({
    day, newDone: n, reverseDone: 1, reviewsDone: 2, goalReached: true, neutral: false, jokerUsed: false, xp: 0, dueAtStartIds: [],
  });

  it('Verlauf: n Lerntage bis heute, fehlende Tage = 0', () => {
    const h = reviewHistory([rec('2026-10-08', 5), rec('2026-10-10', 1)], '2026-10-10', 4);
    expect(h).toEqual([
      { day: '2026-10-07', value: 0 },
      { day: '2026-10-08', value: 8 },
      { day: '2026-10-09', value: 0 },
      { day: '2026-10-10', value: 4 },
    ]);
  });

  it('Vorschau: überfällige zählen zu heute, Lerntag-Grenze 04:00, Warteschlange zählt nicht', () => {
    const cards = [
      reviewCard('a', at(2026, 10, 1, 9)), // überfällig
      reviewCard('b', at(2026, 10, 10, 20)), // heute
      reviewCard('c', at(2026, 10, 11, 3, 30)), // 03:30 → noch heute
      reviewCard('d', at(2026, 10, 11, 4, 0)), // morgen
      learningCard('e', at(2026, 10, 12, 9)), // übermorgen
      reviewCard('f', at(2026, 10, 20, 9)), // außerhalb
      queuedReverse('g', at(2026, 10, 9)),
    ];
    expect(dueForecast(cards, '2026-10-10', 3).map((d) => d.value)).toEqual([3, 1, 1]);
  });
});

describe('Prognose: Ziel erreicht', () => {
  const opts = { windowDays: 14, minDays: 3, stableAfterDays: 45 };
  /** Spanisch → Deutsch-Karte, eingeführt am Lerntag (12 Uhr) */
  const introducedOn = (id: string, y: number, m: number, d: number) => ({ ...reviewCard(id, at(2026, 12, 30)), introducedAt: at(y, m, d, 12).getTime() });
  const wordsOn = (n: number, y: number, m: number, d: number, prefix: string) =>
    Array.from({ length: n }, (_, i) => introducedOn(`${prefix}${i}`, y, m, d));

  it('rechnet mit neuen Wörtern pro Tag der letzten 14 Tage, Tage ohne Lernen zählen mit', () => {
    // 17.–30.11. = 14 Tage, an 7 davon je 12 Wörter → 6 pro Tag; 84 eingeführt, 16 offen → 3 Tage
    const cards = [0, 2, 4, 6, 8, 10, 12].flatMap((d) => wordsOn(12, 2026, 11, 17 + d, `d${d}-`));
    const f = goalForecast(cards, 100, '2026-11-30', opts);
    expect(f.status).toBe('forecast');
    expect(f.introduced).toBe(84);
    expect(f.ratePerDay).toBe(6);
    expect(f.allIntroducedDay).toBe('2026-12-03');
    expect(f.allStableDay).toBe('2027-01-17');
  });

  it('noch zu früh oder kein Tempo: keine Prognose; alles eingeführt: heute', () => {
    expect(goalForecast(wordsOn(12, 2026, 11, 30, 'a'), 100, '2026-11-30', opts)).toMatchObject({ status: 'too-early', allIntroducedDay: null });
    expect(goalForecast([], 100, '2026-11-30', opts).status).toBe('too-early');
    const old = wordsOn(10, 2026, 10, 1, 'o'); // lange her, zuletzt nichts gelernt
    expect(goalForecast(old, 100, '2026-11-30', opts)).toMatchObject({ status: 'stalled', ratePerDay: 0, allIntroducedDay: null });
    expect(goalForecast(wordsOn(5, 2026, 11, 1, 'x'), 5, '2026-11-30', opts)).toMatchObject({ status: 'done', allIntroducedDay: '2026-11-30' });
  });
});
