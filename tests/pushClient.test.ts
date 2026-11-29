import { describe, expect, it } from 'vitest';
import { statusKey, urlBase64ToUint8Array } from '../src/app/push.ts';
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

  it('Standard: aus, morgens 07:15, abends 20:00', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ remindersEnabled: false, reminderMorning: '07:15', reminderEvening: '20:00' });
  });
});
