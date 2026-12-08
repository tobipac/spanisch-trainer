import { describe, expect, it } from 'vitest';
import { needsSync, statusKey, syncKey, urlBase64ToUint8Array } from '../src/app/push.ts';
import { PUSH_RESYNC_HOURS } from '../src/config/reminders.ts';
import { DEFAULT_SETTINGS } from '../src/db/repository.ts';

describe('Erinnerungen (App)', () => {
  it('VAPID-Schlüssel Base64URL → Bytes', () => {
    expect([...urlBase64ToUint8Array('AQID')]).toEqual([1, 2, 3]);
    expect([...urlBase64ToUint8Array('-_8')]).toEqual([251, 255]);
  });

  it('Status wird nur gemeldet, wenn er sich ändert', () => {
    expect(statusKey({ goalDay: '2026-11-29', streak: 4 })).toBe('2026-11-29|4');
    expect(statusKey({ streak: 4 })).not.toBe(statusKey({ goalDay: '2026-11-29', streak: 4 }));
  });

  it('Abgleich mit dem Server: bei fehlender/neuer Anmeldung, geändertem Stand oder nach Ablauf', () => {
    const times = { morning: '07:15', evening: '20:00' };
    const key = syncKey(times, { goalDay: '2026-12-08', streak: 3 }, 'Europe/Vienna');
    const t = Date.UTC(2026, 11, 8, 12);
    const last = { endpoint: 'https://push/a', key, at: t };
    expect(needsSync(null, 'https://push/a', key, t)).toBe(true); // nie abgeglichen
    expect(needsSync(last, 'https://push/a', key, t + 60_000)).toBe(false); // alles gleich
    expect(needsSync(last, 'https://push/b', key, t)).toBe(true); // iOS hat neu angemeldet
    expect(needsSync(last, 'https://push/a', syncKey({ ...times, evening: null }, { streak: 3 }, 'Europe/Vienna'), t)).toBe(true);
    expect(needsSync(last, 'https://push/a', key, t + PUSH_RESYNC_HOURS * 3_600_000)).toBe(true); // regelmäßig auffrischen
  });

  it('Standard: aus, morgens 07:15, abends 20:00', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ remindersEnabled: false, reminderMorning: '07:15', reminderEvening: '20:00' });
  });
});
