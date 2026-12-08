import { useState } from 'react';
import { disableReminders, enableReminders, pushAvailability, sendTestReminder } from '../app/push.ts';
import { REMINDER_EVENING_DEFAULT, REMINDER_MORNING_DEFAULT } from '../config/reminders.ts';
import type { Settings } from '../domain/types.ts';

interface Props {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  /** aktueller Stand fürs erste Melden (Tagesziel heute, Streak) */
  status: () => Promise<{ goalDay?: string; streak: number }>;
}

const btn = 'min-h-11 rounded-xl px-4 font-semibold active:scale-95 disabled:opacity-40';
const btnSecondary = `${btn} bg-white text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100`;

const AVAILABILITY_TEXT = {
  'not-installed': 'Erinnerungen gibt es nur in der installierten App (Safari → Teilen → „Zum Home-Bildschirm“).',
  unsupported: 'Dieses Gerät unterstützt keine Erinnerungen (iOS ab 16.4 nötig).',
  'not-configured': 'Der Erinnerungs-Server ist noch nicht eingerichtet.',
  denied: 'Benachrichtigungen sind blockiert. Erlauben unter iOS-Einstellungen → Mitteilungen → Spanisch.',
} as const;

/** Einstellungen → Erinnerungen: morgens zur festen Uhrzeit, abends nur, wenn das Tagesziel fehlt. */
export function RemindersSection({ settings, update, status }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const availability = pushAvailability();

  const times = (patch: Partial<Settings> = {}) => {
    const s = { ...settings, ...patch };
    return { morning: s.reminderMorning || null, evening: s.reminderEvening || null };
  };

  const run = async (action: () => Promise<void>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await action();
      if (ok) setMsg(ok);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Das hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (on: boolean) =>
    run(async () => {
      if (on) {
        await enableReminders(times(), await status());
        update({ remindersEnabled: true });
      } else {
        await disableReminders();
        update({ remindersEnabled: false });
      }
    });

  /** Uhrzeit ändern; sind Erinnerungen an, gleich an den Server übernehmen. */
  const changeTime = (patch: Pick<Partial<Settings>, 'reminderMorning' | 'reminderEvening'>) => {
    update(patch);
    if (settings.remindersEnabled) void run(() => enableReminders(times(patch)));
  };

  if (availability !== 'ok' && !settings.remindersEnabled) {
    return <p className="text-sm">{AVAILABILITY_TEXT[availability]}</p>;
  }

  return (
    <>
      <label className="flex min-h-11 items-center justify-between">
        <span>Erinnerungen</span>
        <input
          type="checkbox"
          checked={settings.remindersEnabled}
          disabled={busy}
          onChange={(e) => void toggle(e.target.checked)}
          className="size-6 accent-accent"
        />
      </label>

      <div className={`flex flex-col gap-3 ${settings.remindersEnabled ? '' : 'opacity-50'}`}>
        <TimeRow
          label="Morgens"
          hint="Zeit für Spanisch"
          defaultTime={REMINDER_MORNING_DEFAULT}
          value={settings.reminderMorning}
          disabled={busy || !settings.remindersEnabled}
          onChange={(v) => changeTime({ reminderMorning: v })}
        />
        <TimeRow
          label="Abends"
          hint="nur wenn das Tagesziel noch fehlt – damit dein Streak bleibt"
          defaultTime={REMINDER_EVENING_DEFAULT}
          value={settings.reminderEvening}
          disabled={busy || !settings.remindersEnabled}
          onChange={(v) => changeTime({ reminderEvening: v })}
        />
      </div>

      {settings.remindersEnabled && (
        <button type="button" className={btnSecondary} disabled={busy} onClick={() => void run(async () => sendTestReminder(times(), await status()), 'Test-Erinnerung verschickt.')}>
          Test-Erinnerung senden
        </button>
      )}
      {msg && <p className="text-sm">{msg}</p>}
      <p className="text-xs text-neutral-500">
        Für Erinnerungen speichert ein kleiner Server nur die Push-Adresse dieses Geräts, die Uhrzeiten, die Zeitzone,
        ob dein Tagesziel heute erreicht ist und deine Streak-Länge. Wörter und Lernstand bleiben auf dem Gerät.
      </p>
    </>
  );
}

function TimeRow({
  label,
  hint,
  defaultTime,
  value,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  defaultTime: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  const on = value !== '';
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p>{label}</p>
        <p className="text-xs text-neutral-500">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <input
          type="time"
          value={value}
          disabled={disabled || !on}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          aria-label={`${label}: Uhrzeit`}
          className="min-h-11 rounded-xl bg-white px-2 tabular-nums disabled:opacity-50 dark:bg-neutral-800"
        />
        <input
          type="checkbox"
          checked={on}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked ? defaultTime : '')}
          aria-label={`${label}: an/aus`}
          className="size-6 accent-accent"
        />
      </div>
    </div>
  );
}
