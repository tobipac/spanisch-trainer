import { describe, expect, it } from 'vitest';
import { readSubscription, readTime, readTimeZone } from '../api/_lib/http.js';
import { ALL_TEXTS, pickMessage } from '../api/_lib/messages.js';
import { dueReminders, learningDayAt, localParts, parseTime, type PushRecord } from '../api/_lib/schedule.js';
import type { Sender } from '../api/_lib/send.js';
import type { PushStore } from '../api/_lib/store.js';
import { runTick } from '../api/_lib/tick.js';

const TZ = 'Europe/Vienna';
/** Uhrzeit in Wien (Winterzeit, UTC+1) als Date */
const vienna = (date: string, time: string) => new Date(`${date}T${time}:00+01:00`);

const rec = (over: Partial<PushRecord> = {}): PushRecord => ({
  subscription: { endpoint: 'https://push.example/abc', keys: { p256dh: 'p', auth: 'a' } },
  morning: '07:15',
  evening: '20:00',
  timeZone: TZ,
  updatedAt: 0,
  ...over,
});

describe('Zeitrechnung', () => {
  it('lokale Uhrzeit und Lerntag (Wechsel 04:00) in der Zeitzone', () => {
    expect(localParts(vienna('2026-11-29', '07:15'), TZ)).toEqual({ date: '2026-11-29', minutes: 435 });
    expect(learningDayAt(vienna('2026-11-30', '03:30'), TZ)).toBe('2026-11-29');
    expect(learningDayAt(vienna('2026-11-30', '04:00'), TZ)).toBe('2026-11-30');
    // Sommerzeit (UTC+2)
    expect(localParts(new Date('2026-07-01T05:15:00Z'), TZ).minutes).toBe(435);
  });

  it('Uhrzeiten HH:MM', () => {
    expect(parseTime('07:15')).toBe(435);
    expect(parseTime('7:15')).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime(null)).toBeNull();
  });
});

describe('Fällige Erinnerungen', () => {
  it('morgens ab 07:15 bis eine Stunde danach, einmal pro Tag', () => {
    expect(dueReminders(rec(), vienna('2026-11-29', '07:10'))).toEqual([]);
    expect(dueReminders(rec(), vienna('2026-11-29', '07:15'))).toEqual(['morning']);
    expect(dueReminders(rec(), vienna('2026-11-29', '08:14'))).toEqual(['morning']);
    expect(dueReminders(rec(), vienna('2026-11-29', '08:15'))).toEqual([]);
    expect(dueReminders(rec({ sentMorning: '2026-11-29' }), vienna('2026-11-29', '07:20'))).toEqual([]);
  });

  it('abends ab 20:00 nur, wenn das Tagesziel heute nicht erreicht ist', () => {
    expect(dueReminders(rec(), vienna('2026-11-29', '20:05'))).toEqual(['evening']);
    expect(dueReminders(rec({ goalDay: '2026-11-29' }), vienna('2026-11-29', '20:05'))).toEqual([]);
    expect(dueReminders(rec({ goalDay: '2026-11-28' }), vienna('2026-11-29', '20:05'))).toEqual(['evening']);
    expect(dueReminders(rec({ sentEvening: '2026-11-29' }), vienna('2026-11-29', '20:30'))).toEqual([]);
  });

  it('auch morgens keine Erinnerung, wenn schon gelernt wurde; ausgeschaltete Zeiten entfallen', () => {
    expect(dueReminders(rec({ goalDay: '2026-11-29' }), vienna('2026-11-29', '07:20'))).toEqual([]);
    expect(dueReminders(rec({ morning: null }), vienna('2026-11-29', '07:20'))).toEqual([]);
    expect(dueReminders(rec({ evening: null }), vienna('2026-11-29', '20:05'))).toEqual([]);
  });
});

describe('Nachrichten', () => {
  it('ersetzt {streak} und nutzt Streak-Texte erst ab 2 Tagen', () => {
    const streak = pickMessage('evening', 12, () => 0); // 0 < 0.6 → Streak-Pool, erster Text
    expect(streak.body).toContain('12');
    expect(streak.body).not.toContain('{');
    expect(pickMessage('morning', 5, () => 0).body).toBe('🔥 5 Tage in Folge! Mach heute einfach weiter.');
    const noStreak = pickMessage('evening', 1, () => 0);
    expect(ALL_TEXTS.EVENING).toContain(noStreak.body);
    expect(pickMessage('morning', 0, () => 0.99).tag).toBe('reminder-morning');
  });
});

describe('Eingaben prüfen', () => {
  it('Push-Anmeldung, Uhrzeit und Zeitzone', () => {
    expect(readSubscription({ endpoint: 'https://x', keys: { p256dh: 'p', auth: 'a' } })).not.toBeNull();
    expect(readSubscription({ endpoint: 'http://x', keys: { p256dh: 'p', auth: 'a' } })).toBeNull();
    expect(readSubscription({ endpoint: 'https://x' })).toBeNull();
    expect(readTime('20:00')).toBe('20:00');
    expect(readTime('')).toBeNull();
    expect(readTime('25:00')).toBeUndefined();
    expect(readTimeZone('Europe/Vienna')).toBe('Europe/Vienna');
    expect(readTimeZone('Mars/Olympus')).toBe('Europe/Vienna');
  });
});

describe('Endpunkte (ohne Server-Konfiguration)', () => {
  it('Taktgeber ohne gültiges Geheimnis: 401', async () => {
    const { GET } = await import('../api/push/tick.js');
    expect((await GET(new Request('https://x/api/push/tick'))).status).toBe(401);
    expect((await GET(new Request('https://x/api/push/tick?key=falsch'))).status).toBe(401);
  });

  it('Anmeldung mit ungültigen Daten: 400, bevor der Speicher gebraucht wird', async () => {
    const { POST } = await import('../api/push/subscribe.js');
    const req = (body: unknown) => new Request('https://x/api/push/subscribe', { method: 'POST', body: JSON.stringify(body) });
    expect((await POST(req({}))).status).toBe(400);
    expect((await POST(req({ subscription: { endpoint: 'https://p', keys: { p256dh: 'p', auth: 'a' } }, morning: '7 Uhr', evening: null }))).status).toBe(400);
  });
});

describe('Taktgeber', () => {
  function fakeStore(initial: Record<string, PushRecord>): PushStore & { data: Map<string, PushRecord> } {
    const data = new Map(Object.entries(initial));
    return {
      data,
      list: async () => [...data].map(([id, r]) => ({ id, rec: r })),
      get: async (id) => data.get(id) ?? null,
      put: async (id, r) => void data.set(id, r),
      remove: async (id) => void data.delete(id),
      count: async () => data.size,
    };
  }

  it('verschickt fällige Erinnerungen und merkt sich den Tag', async () => {
    const store = fakeStore({ a: rec(), b: rec({ goalDay: '2026-11-29' }) });
    const sent: string[] = [];
    const send: Sender = async (_s, m) => (sent.push(m.tag), 'ok');
    const report = await runTick(store, send, vienna('2026-11-29', '20:05'));
    expect(report.sent).toEqual([{ id: 'a', kind: 'evening' }]);
    expect(sent).toEqual(['reminder-evening']);
    expect(store.data.get('a')!.sentEvening).toBe('2026-11-29');
    // zweiter Durchlauf 5 min später: nichts doppelt
    expect((await runTick(store, send, vienna('2026-11-29', '20:10'))).sent).toEqual([]);
  });

  it('abbestellte Geräte werden entfernt, Fehler beim nächsten Durchlauf wiederholt', async () => {
    const sub = (endpoint: string) => ({ subscription: { endpoint, keys: { p256dh: 'p', auth: 'a' } } });
    const store = fakeStore({ gone: rec(sub('https://push.example/gone')), flaky: rec(sub('https://push.example/flaky')) });
    const send: Sender = async (s) => (s.endpoint.endsWith('/gone') ? 'gone' : 'error');
    const report = await runTick(store, send, vienna('2026-11-29', '07:20'));
    expect(report.removed).toEqual(['gone']);
    expect(report.failed).toEqual(['flaky']);
    expect(store.data.has('gone')).toBe(false);
    expect(store.data.get('flaky')!.sentMorning).toBeUndefined();
  });
});
