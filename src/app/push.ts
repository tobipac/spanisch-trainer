// Erinnerungen per Web Push: Anmelden, Uhrzeiten ändern, Tagesziel melden, Test, Abmelden.
// Zum Server gehen nur: Push-Adresse des Geräts, Uhrzeiten, Zeitzone, Lerntag des Tagesziels, Streak.
import { PUSH_API, PUSH_RESYNC_HOURS, VAPID_PUBLIC_KEY } from '../config/reminders.ts';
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

export interface ReminderStatus {
  goalDay?: string;
  streak?: number;
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// --- Abgleich mit dem Server ---
// iOS verliert die Push-Anmeldung einer installierten App immer wieder (Neustart, iOS-Update, lange
// nicht geöffnet …): pushManager.getSubscription() liefert dann null, und der Server schickt an eine
// tote Adresse. Deshalb meldet die App sich bei jedem Öffnen still neu an, sobald die Anmeldung fehlt,
// sich die Push-Adresse oder der Stand geändert hat oder der letzte Abgleich zu lange her ist.

const SYNC_KEY = 'push-sync';

export interface SyncRecord {
  endpoint: string;
  /** Uhrzeiten, Zeitzone, Tagesziel und Streak beim letzten Abgleich */
  key: string;
  at: number;
}

export const statusKey = (s: ReminderStatus) => `${s.goalDay ?? '-'}|${s.streak ?? '-'}`;
export const syncKey = (times: ReminderTimes, status: ReminderStatus, tz: string) =>
  `${times.morning ?? '-'}|${times.evening ?? '-'}|${tz}|${statusKey(status)}`;

/** Muss die Anmeldung (wieder) an den Server? Rein, getestet. */
export function needsSync(last: SyncRecord | null, endpoint: string, key: string, nowMs: number): boolean {
  return !last || last.endpoint !== endpoint || last.key !== key || nowMs - last.at >= PUSH_RESYNC_HOURS * 3_600_000;
}

function readSync(): SyncRecord | null {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    return raw ? (JSON.parse(raw) as SyncRecord) : null;
  } catch {
    return null;
  }
}

function writeSync(rec: SyncRecord | null): void {
  try {
    if (rec) localStorage.setItem(SYNC_KEY, JSON.stringify(rec));
    else localStorage.removeItem(SYNC_KEY);
  } catch {
    // kein localStorage: dann eben beim nächsten Öffnen erneut abgleichen
  }
}

/** Anmeldung holen; fehlt sie (iOS hat sie verworfen), neu anlegen – Erlaubnis muss schon erteilt sein. */
async function ensureSubscription(): Promise<PushSubscription> {
  const reg = await navigator.serviceWorker.ready;
  return (
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }))
  );
}

async function register(times: ReminderTimes, status: ReminderStatus, force: boolean): Promise<void> {
  const sub = await ensureSubscription();
  const tz = timeZone();
  const key = syncKey(times, status, tz);
  const last = readSync();
  if (!force && !needsSync(last, sub.endpoint, key, Date.now())) return;
  // Alte, von iOS verworfene Adresse dem Server melden, damit sie dort nicht liegen bleibt.
  const previousEndpoint = last && last.endpoint !== sub.endpoint ? last.endpoint : undefined;
  await post(PUSH_API.subscribe, { subscription: sub.toJSON(), ...times, timeZone: tz, ...status, previousEndpoint });
  writeSync({ endpoint: sub.endpoint, key, at: Date.now() });
}

/**
 * Erinnerungen einschalten oder Uhrzeiten übernehmen. Muss beim ersten Mal direkt aus einem Tap
 * aufgerufen werden (iOS fragt die Erlaubnis nur dann).
 */
export async function enableReminders(times: ReminderTimes, status: ReminderStatus = {}): Promise<void> {
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') {
    throw new Error('Benachrichtigungen sind nicht erlaubt.');
  }
  await register(times, status, true);
}

/**
 * Beim Öffnen der App (Erinnerungen an): Anmeldung prüfen, bei Bedarf still erneuern, Tagesziel und
 * Streak melden. Fehler still – beim nächsten Öffnen erneut.
 */
export async function syncReminders(times: ReminderTimes, status: ReminderStatus): Promise<void> {
  try {
    if (pushAvailability() !== 'ok' || Notification.permission !== 'granted') return;
    await register(times, status, false);
  } catch {
    // offline, iOS verweigert die Anmeldung ohne Tap o. ä.: der Test-Button meldet dann neu an
  }
}

export async function disableReminders(): Promise<void> {
  writeSync(null);
  const sub = await currentSubscription();
  if (!sub) return;
  await post(PUSH_API.unsubscribe, { endpoint: sub.endpoint }).catch(() => undefined);
  await sub.unsubscribe();
}

/** Test aus den Einstellungen (ein Tap): Anmeldung dabei erneuern, falls iOS sie verworfen hat. */
export async function sendTestReminder(times: ReminderTimes, status: ReminderStatus): Promise<void> {
  await enableReminders(times, status);
  const sub = await currentSubscription();
  if (!sub) throw new Error('Dieses Gerät ist nicht angemeldet.');
  await post(PUSH_API.test, { endpoint: sub.endpoint });
}
