// Ein Durchlauf des Taktgebers (alle 5 min): fällige Erinnerungen verschicken. Getestet mit Fakes.
import { pickMessage } from './messages.js';
import { dueReminders, learningDayAt, type ReminderKind } from './schedule.js';
import type { Sender } from './send.js';
import type { PushStore } from './store.js';

export interface TickReport {
  checked: number;
  sent: Array<{ id: string; kind: ReminderKind }>;
  removed: string[];
  failed: string[];
}

export async function runTick(store: PushStore, send: Sender, now: Date, random: () => number = Math.random): Promise<TickReport> {
  const report: TickReport = { checked: 0, sent: [], removed: [], failed: [] };
  for (const { id, rec } of await store.list()) {
    report.checked++;
    const kinds = dueReminders(rec, now);
    if (kinds.length === 0) continue;
    const day = learningDayAt(now, rec.timeZone);
    const next = { ...rec };
    for (const kind of kinds) {
      const result = await send(rec.subscription, pickMessage(kind, rec.streak ?? 0, random));
      if (result === 'gone') {
        await store.remove(id);
        report.removed.push(id);
        break;
      }
      if (result === 'error') {
        report.failed.push(id);
        continue; // beim nächsten Durchlauf (innerhalb des Zeitfensters) erneut versuchen
      }
      if (kind === 'morning') next.sentMorning = day;
      else next.sentEvening = day;
      report.sent.push({ id, kind });
    }
    if (!report.removed.includes(id) && (next.sentMorning !== rec.sentMorning || next.sentEvening !== rec.sentEvening)) {
      await store.put(id, next);
    }
  }
  return report;
}
