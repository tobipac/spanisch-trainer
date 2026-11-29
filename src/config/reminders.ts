// Erinnerungen per Web Push (Nutzerentscheidung 29.11.2026, Ausnahme von „kein Backend“, siehe CLAUDE.md).

/** Standard-Uhrzeiten (in den Einstellungen änderbar). */
export const REMINDER_MORNING_DEFAULT = '07:15';
export const REMINDER_EVENING_DEFAULT = '20:00';

/** Schnittstellen des kleinen Servers (Vercel-Funktionen unter api/push/). */
export const PUSH_API = {
  subscribe: '/api/push/subscribe',
  unsubscribe: '/api/push/unsubscribe',
  status: '/api/push/status',
  test: '/api/push/test',
} as const;

/** Öffentlicher VAPID-Schlüssel, beim Build aus der Vercel-Umgebungsvariable VITE_VAPID_PUBLIC_KEY. */
export const VAPID_PUBLIC_KEY: string = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';
