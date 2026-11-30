// Sprachausgabe (SPEC.md Abschnitt 6): vorab gesprochene Clips (Piper), sonst die Stimme des Handys
// (speechSynthesis). Die App bleibt ohne Audio voll nutzbar: alle Funktionen sind stille No-ops, wenn nichts verfügbar ist.
import { CLIP_MEMORY_CACHE, clipPlaybackRate } from '../config/audio.ts';
import { clipUrl } from './clips.ts';
import { chooseVoice } from './voices.ts';

const synth = (): SpeechSynthesis | undefined =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;

let voices: SpeechSynthesisVoice[] = [];
const voiceListeners = new Set<() => void>();

function loadVoices(): void {
  voices = synth()?.getVoices() ?? [];
  voiceListeners.forEach((l) => l());
}

/** Benachrichtigung, sobald iOS die Stimmen (nach-)geladen hat. Gibt eine Abmeldefunktion zurück. */
export function onVoicesChanged(listener: () => void): () => void {
  voiceListeners.add(listener);
  return () => voiceListeners.delete(listener);
}

// iOS lädt die Stimmen verzögert: erst nach „voiceschanged“ auslesen.
const s = synth();
if (s) {
  loadVoices();
  s.addEventListener?.('voiceschanged', loadVoices);
}

export function availableVoices(): SpeechSynthesisVoice[] {
  return voices;
}

export function hasSpanishVoice(): boolean {
  return chooseVoice(voices) !== undefined;
}

// --- Clips über ein gemeinsames Audio-Element (iOS: einmal per Tap entsperrt, danach frei abspielbar) ---

let audio: HTMLAudioElement | null = null;
const audioEl = (): HTMLAudioElement | null => {
  if (typeof Audio === 'undefined') return null;
  audio ??= new Audio();
  return audio;
};

/** Winziges stilles WAV (1 Sample) zum Entsperren, als Blob-URL. */
function silentWavUrl(): string {
  const buf = new ArrayBuffer(46);
  const v = new DataView(buf);
  const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 38, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, 2, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/**
 * iOS gibt Audio erst nach einer Nutzerberührung frei. Aufruf direkt im Tap-Handler
 * (z. B. „Lernen starten“) entsperrt das Audio-Element für die Clips und die Sprachausgabe.
 */
export function unlockAudio(): void {
  const el = audioEl();
  if (el) {
    el.src = silentWavUrl();
    void el.play().catch(() => undefined);
  }
  const sy = synth();
  if (!sy) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  sy.speak(u);
}

/** Zuletzt geladene Clips als Blob-URLs (Abspielen über Blobs umgeht Safaris Range-Anfragen an den Service Worker). */
const blobs = new Map<string, Promise<string>>();

function loadClip(url: string): Promise<string> {
  const hit = blobs.get(url);
  if (hit) {
    blobs.delete(url);
    blobs.set(url, hit); // als zuletzt benutzt markieren
    return hit;
  }
  const p = fetch(url).then(async (res) => {
    if (!res.ok) throw new Error(`Clip fehlt (${res.status})`);
    return URL.createObjectURL(await res.blob());
  });
  p.catch(() => blobs.delete(url));
  blobs.set(url, p);
  while (blobs.size > CLIP_MEMORY_CACHE) {
    const [oldest, old] = blobs.entries().next().value as [string, Promise<string>];
    blobs.delete(oldest);
    void old.then(URL.revokeObjectURL, () => undefined);
  }
  return p;
}

/** Clips der nächsten Karte schon laden, damit das Vorlesen sofort startet. */
export function prefetchClips(texts: string[]): void {
  for (const t of texts) {
    const url = clipUrl(t);
    if (url) void loadClip(url).catch(() => undefined);
  }
}

let playToken = 0;

/**
 * Laufende und noch ladende Wiedergabe abbrechen – beim Kartenwechsel. Sonst spielte ein Clip, der beim
 * schnellen Weiterklicken noch lud, erst auf der nächsten Karte (z. B. das spanische Wort der vorigen Karte).
 */
export function stopSpeaking(): void {
  playToken++;
  audio?.pause();
  synth()?.cancel();
}

async function playClip(url: string, rate: number): Promise<void> {
  const el = audioEl();
  if (!el) throw new Error('kein Audio');
  const token = ++playToken;
  el.pause();
  const src = await loadClip(url);
  if (token !== playToken) return; // inzwischen wurde etwas anderes angetippt
  el.src = src;
  el.playbackRate = clipPlaybackRate(rate);
  el.defaultPlaybackRate = clipPlaybackRate(rate);
  el.preservesPitch = true;
  await el.play();
}

export interface SpeakOptions {
  rate: number;
  voiceURI?: string;
}

/** Vorlesen: Clip, wenn vorhanden; sonst (oder wenn der Clip nicht lädt, z. B. offline) die Stimme des Handys. */
export function speak(text: string, options: SpeakOptions): void {
  if (!text) return;
  synth()?.cancel();
  const url = clipUrl(text);
  if (url && audioEl()) {
    void playClip(url, options.rate).catch(() => speakWithVoice(text, options));
    return;
  }
  speakWithVoice(text, options);
}

function speakWithVoice(text: string, { rate, voiceURI }: SpeakOptions): void {
  const sy = synth();
  if (!sy) return;
  audio?.pause();
  if (voices.length === 0) loadVoices();
  const voice = chooseVoice(voices, voiceURI);
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang ?? 'es-ES';
  if (voice) u.voice = voice;
  u.rate = rate;
  sy.cancel(); // laufende Ausgabe abbrechen, damit schnelle Taps nicht nachhallen
  sy.speak(u);
}
