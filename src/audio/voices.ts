// Stimmenwahl für die Sprachausgabe (SPEC.md Abschnitt 6). Reine Logik, getestet.

/** Das Nötigste aus SpeechSynthesisVoice – so auch ohne Browser testbar. */
export interface VoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
}

/**
 * Qualität einer Stimme, erkannt an voiceURI/Namen wie iOS sie liefert
 * (z. B. com.apple.voice.premium.es-ES.Monica, „Mónica (Erweitert)“):
 * premium > enhanced > standard > compact > novelty (Spaßstimmen wie Eddy, Grandma).
 */
export type VoiceQuality = 'premium' | 'enhanced' | 'standard' | 'compact' | 'novelty';

const QUALITY_RANK: Record<VoiceQuality, number> = { premium: 0, enhanced: 1, standard: 2, compact: 3, novelty: 4 };

export const QUALITY_LABELS: Record<VoiceQuality, string> = {
  premium: 'Premium',
  enhanced: 'Erweitert',
  standard: 'Standard',
  compact: 'Kompakt',
  novelty: 'Spaßstimme',
};

/** Apples Spaß- und Eloquence-Stimmen klingen für Vokabeln ungeeignet. */
const NOVELTY = /eloquence|novelty|\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|abuela|abuelo)\b/i;

export function voiceQuality(v: VoiceInfo): VoiceQuality {
  const s = `${v.voiceURI} ${v.name}`;
  if (NOVELTY.test(s)) return 'novelty';
  if (/premium/i.test(s)) return 'premium';
  if (/enhanced|erweitert|verbessert|mejorad/i.test(s)) return 'enhanced';
  if (/compact|kompakt/i.test(s)) return 'compact';
  return 'standard';
}

const norm = (lang: string) => lang.replace('_', '-').toLowerCase();
/** es-ES zuerst, dann es-MX, dann übrige Spanisch-Varianten */
const langRank = (v: VoiceInfo) => (norm(v.lang) === 'es-es' ? 0 : norm(v.lang) === 'es-mx' ? 1 : 2);
const isSpanish = (v: VoiceInfo) => norm(v.lang).startsWith('es');

/** Sortierung: Variante (es-ES vor es-MX vor es-*), innerhalb davon nach Qualität. */
const byPreference = (a: VoiceInfo, b: VoiceInfo) =>
  langRank(a) - langRank(b) || QUALITY_RANK[voiceQuality(a)] - QUALITY_RANK[voiceQuality(b)];

/**
 * Priorität: 1. gespeicherte Stimme, 2. es-ES in bester Qualität (Premium → Erweitert → Standard
 * → Kompakt), 3. es-MX, 4. es-*. Spaßstimmen nur, wenn sonst nichts da ist.
 * Liefert undefined, wenn keine spanische Stimme vorhanden ist.
 */
export function chooseVoice<V extends VoiceInfo>(voices: readonly V[], savedURI?: string): V | undefined {
  const saved = savedURI ? voices.find((v) => v.voiceURI === savedURI) : undefined;
  if (saved) return saved;
  return bestVoice(voices);
}

/** Beste spanische Stimme ohne Berücksichtigung der gespeicherten Wahl. */
export function bestVoice<V extends VoiceInfo>(voices: readonly V[]): V | undefined {
  return [...voices].filter(isSpanish).sort(byPreference)[0];
}

/** Alle spanischen Stimmen für die Auswahl in den Einstellungen (es-ES zuerst, beste Qualität oben). */
export function spanishVoices<V extends VoiceInfo>(voices: readonly V[]): V[] {
  return voices.filter(isSpanish).sort(byPreference);
}

/** Gibt es eine es-ES-Stimme, die besser ist als die gerade verwendete? (für den Hinweis in den Einstellungen) */
export function betterVoiceAvailable<V extends VoiceInfo>(voices: readonly V[], current: V | undefined): V | undefined {
  const best = bestVoice(voices);
  if (!best || !current || best.voiceURI === current.voiceURI) return undefined;
  return byPreference(best, current) < 0 ? best : undefined;
}

/** Hat das Gerät schon eine hochwertige (Premium/Erweitert) es-ES-Stimme? */
export function hasHighQualitySpainVoice(voices: readonly VoiceInfo[]): boolean {
  return voices.some((v) => norm(v.lang) === 'es-es' && QUALITY_RANK[voiceQuality(v)] <= QUALITY_RANK.enhanced);
}
