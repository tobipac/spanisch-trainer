// Konstanten der Erinnerungen (Server). Werte der App: src/config/reminders.ts.

/** Zeitzone, wenn die App keine mitschickt. */
export const DEFAULT_TIME_ZONE = 'Europe/Vienna';

/** Der Lerntag wechselt um 04:00 (wie in der App, src/domain/learningDay.ts). */
export const DAY_START_HOUR = 4;

/**
 * Eine Erinnerung darf bis zu so viele Minuten nach ihrer Uhrzeit noch verschickt werden
 * (falls ein Aufruf des Taktgebers ausfällt), danach entfällt sie für diesen Tag.
 */
export const SEND_WINDOW_MINUTES = 60;

/** Schutz gegen Missbrauch der öffentlichen Anmelde-Schnittstelle: höchstens so viele Geräte. */
export const MAX_SUBSCRIPTIONS = 10;

/** So lange hält der Push-Dienst eine Nachricht vor, wenn das Gerät offline ist (Sekunden). */
export const PUSH_TTL_SECONDS = 3 * 3600;
