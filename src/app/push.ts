// Erinnerungen per Web Push: Anmelden, Uhrzeiten ändern, Tagesziel melden, Test, Abmelden.
// Zum Server gehen nur: Push-Adresse des Geräts, Uhrzeiten, Zeitzone, Lerntag des Tagesziels, Streak.
import { PUSH_API, VAPID_PUBLIC_KEY } from '../config/reminders.ts';
import { isStandalone } from './platform.ts';

export type PushAvailability = 'ok' | 'not-installed' | 'unsupported' | 'not-configured' | 'denied';

/** Kann dieses Gerät Erinnerungen bekommen? (iOS: nur als installierte App ab iOS 16.4) */
export function pushAvailability(): PushAvailability {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isStandalone() ? 'unsupported' : 'not-installed';
  }
  if (!VAPID_PUBLIC_KEY) return 'not-configured';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
}

/** VAPID-Schlüssel (Base64URL) → Bytes für pushManager.subscribe. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function post(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Server antwortet mit ${res.status}`);
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export interface ReminderTimes {
  /** HH:MM oder null = aus */
  morning: string | null;
  evening: string | null;
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Erinnerungen einschalten oder Uhrzeiten übernehmen. Muss beim ersten Mal direkt aus einem Tap
 * aufgerufen werden (iOS fragt die Erlaubnis nur dann).
 */
export async function enableReminders(times: ReminderTimes, status: { goalDay?: string; streak?: number } = {}): Promise<void> {
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') {
    throw new Error('Benachrichtigungen sind nicht erlaubt.');
  }
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));
  await post(PUSH_API.subscribe, { subscription: sub.toJSON(), ...times, timeZone: timeZone(), ...status });
  rememberReported(statusKey(status));
}

export async function disableReminders(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await post(PUSH_API.unsubscribe, { endpoint: sub.endpoint }).catch(() => undefined);
  await sub.unsubscribe();
}

export async function sendTestReminder(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) throw new Error('Dieses Gerät ist nicht angemeldet.');
  await post(PUSH_API.test, { endpoint: sub.endpoint });
}

// --- Tagesziel und Streak melden (nur wenn sich etwas geändert hat) ---

const REPORTED_KEY = 'push-status-reported';
export const statusKey = (s: { goalDay?: string; streak?: number }) => `${s.goalDay ?? '-'}|${s.streak ?? '-'}`;

function rememberReported(key: string): void {
  try {
    localStorage.setItem(REPORTED_KEY, key);
  } catch {
    // kein localStorage: dann eben beim nächsten Mal erneut melden
  }
}

/** Meldet Tagesziel-Lerntag und Streak, wenn Erinnerungen an sind und sich der Stand geändert hat. Fehler still. */
export async function reportStatus(status: { goalDay?: string; streak: number }): Promise<void> {
  const key = statusKey(status);
  try {
    if (localStorage.getItem(REPORTED_KEY) === key) return;
  } catch {
    // weiter
  }
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await post(PUSH_API.status, { endpoint: sub.endpoint, ...status });
    rememberReported(key);
  } catch {
    // offline o. ä.: beim nächsten Öffnen erneut
  }
}
