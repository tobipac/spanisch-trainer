// Wann ist welche Erinnerung fällig? Reine Logik, getestet (tests/reminders.test.ts).
import { DAY_START_HOUR, SEND_WINDOW_MINUTES } from './config.js';

export type ReminderKind = 'morning' | 'evening';

/** Was der Server pro Gerät speichert. */
export interface PushRecord {
  subscription: { endpoint: string; keys?: { p256dh?: string; auth?: string } };
  /** HH:MM oder null = aus */
  morning: string | null;
  evening: string | null;
  timeZone: string;
  /** Lerntag (YYYY-MM-DD, Wechsel 04:00), an dem das Tagesziel erreicht wurde */
  goalDay?: string;
  /** Streak laut App beim letzten Melden */
  streak?: number;
  /** Lerntag der zuletzt verschickten Erinnerung je Art */
  sentMorning?: string;
  sentEvening?: string;
  updatedAt: number;
}

/** Datum (YYYY-MM-DD) und Minuten seit Mitternacht in der Zeitzone. */
export function localParts(now: Date, timeZone: string): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** Lerntag in der Zeitzone: vor 04:00 zählt noch zum Vortag. */
export function learningDayAt(now: Date, timeZone: string): string {
  return localParts(new Date(now.getTime() - DAY_START_HOUR * 3_600_000), timeZone).date;
}

/** HH:MM → Minuten seit Mitternacht, sonst null. */
export function parseTime(value: string | null | undefined): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Fällige Erinnerungen: Uhrzeit erreicht (höchstens 60 min danach), heute noch nicht verschickt
 * und Tagesziel heute noch nicht erreicht. Gilt für morgens und abends gleich – wer um 06:30 schon
 * gelernt hat, bekommt um 07:15 keine Erinnerung.
 */
export function dueReminders(rec: PushRecord, now: Date): ReminderKind[] {
  const { minutes } = localParts(now, rec.timeZone);
  const day = learningDayAt(now, rec.timeZone);
  if (rec.goalDay === day) return [];
  const out: ReminderKind[] = [];
  const check = (kind: ReminderKind, time: string | null, sent: string | undefined) => {
    const at = parseTime(time);
    if (at === null || sent === day) return;
    if (minutes >= at && minutes < at + SEND_WINDOW_MINUTES) out.push(kind);
  };
  check('morning', rec.morning, rec.sentMorning);
  check('evening', rec.evening, rec.sentEvening);
  // Fallen beide in dasselbe Fenster (z. B. Zeiten sehr nah beieinander), nur die spätere schicken.
  return out.length === 2 ? ['evening'] : out;
}
