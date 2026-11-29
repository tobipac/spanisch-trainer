// Vorab gesprochene Audio-Clips (Piper, Stimme es_ES-davefx-medium, CC0; erzeugt mit scripts/build-audio.py).
import { DEFAULT_SPEECH_RATE } from './learning.ts';

/** Ordner der Clips (public/audio/<hash>.mp3). */
export const CLIP_BASE_URL = '/audio/';

/** Hörprobe in den Einstellungen – steht auch in scripts/build-audio.py (FIXED_TEXTS). */
export const PROBE_TEXT = 'Hola, ¿qué tal? Vamos a aprender español.';

/**
 * Die Clips sind schon langsam gesprochen (Tempo C, Nutzerentscheidung). Der Regler „Sprechtempo“
 * wirkt relativ: beim Standardwert 1,0-fach, darunter langsamer, darüber schneller.
 */
export const clipPlaybackRate = (speechRate: number) => speechRate / DEFAULT_SPEECH_RATE;

/** So viele zuletzt geladene Clips bleiben im Arbeitsspeicher (schnelles Wiederholen). */
export const CLIP_MEMORY_CACHE = 40;
