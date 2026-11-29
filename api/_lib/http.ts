// Kleine Helfer für die Vercel-Funktionen (Web-Standard Request/Response).
import { DEFAULT_TIME_ZONE } from './config.js';
import { parseTime, type PushRecord } from './schedule.js';

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Push-Anmeldung aus der Anfrage prüfen (Adresse muss https sein). */
export function readSubscription(v: unknown): PushRecord['subscription'] | null {
  const s = v as PushRecord['subscription'] | undefined;
  if (!s || typeof s.endpoint !== 'string' || !s.endpoint.startsWith('https://')) return null;
  if (!s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}

/** HH:MM oder null (aus); alles andere ist ungültig → undefined. */
export function readTime(v: unknown): string | null | undefined {
  if (v === null || v === '') return null;
  return typeof v === 'string' && parseTime(v) !== null ? v : undefined;
}

export function readTimeZone(v: unknown): string {
  if (typeof v !== 'string') return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat('en', { timeZone: v });
    return v;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

export const readDay = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
export const readStreak = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 100_000 ? v : undefined);
