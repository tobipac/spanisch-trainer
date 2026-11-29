// Texte der Erinnerungen – freundlich, kurz, mit etwas Augenzwinkern (angelehnt an Duolingo).
// {streak} wird durch die aktuelle Streak-Länge ersetzt; Texte mit {streak} nur, wenn sie ≥ 2 ist.
import type { ReminderKind } from './schedule.js';

export interface PushMessage {
  title: string;
  body: string;
  /** gleiche Art ersetzt die vorige Benachrichtigung statt sich zu stapeln */
  tag: string;
  url: string;
}

const MORNING: readonly string[] = [
  '¡Buenos días! ☀️ Deine neuen Wörter warten schon auf dich.',
  'Kaffee ☕ + 15 Minuten Spanisch = perfekter Start in den Tag.',
  'Dein Spanisch-Ich von morgen sagt jetzt schon: ¡gracias! 🙏',
  'Ein paar Karten vor dem Frühstück? Die schmecken besser als Toast. 🥐',
  '¿Qué tal? Heute lernst du Wörter, die du morgen in Filmen hörst. 🎬',
  'Kleine Schritte, großer Wortschatz. Los geht’s! 🚀',
  'Die Karten sind wach. Und du? 😄',
];

const MORNING_STREAK: readonly string[] = [
  '🔥 {streak} Tage in Folge! Mach heute einfach weiter.',
  '{streak}-Tage-Streak 🔥 – heute wird’s Tag {next}.',
];

const EVENING: readonly string[] = [
  'Die Karten vermissen dich 🥺 Ein paar Minuten reichen fürs Tagesziel.',
  '¿Todavía no? Dein Tagesziel wartet noch auf dich. 📚',
  'Nur 5 Minuten Spanisch – dann hast du dir den Abend verdient. 🛋️',
  'Psst… heute fehlt noch Spanisch. Wir sagen’s auch niemandem. 🤫',
  'Kurz vor Feierabend: ein paar Karten, und der Tag ist geschafft. ✅',
];

const EVENING_STREAK: readonly string[] = [
  'Dein 🔥 {streak}-Tage-Streak wackelt! Ein paar Karten retten ihn.',
  '{streak} Tage Streak 🔥 – lass ihn heute nicht abreißen!',
  'Oh no, dein {streak}-Tage-Streak! 😱 Noch ist Zeit bis 4 Uhr früh.',
];

const TITLES: Record<ReminderKind, string> = {
  morning: 'Zeit für Spanisch 🇪🇸',
  evening: 'Dein Streak ruft 🔥',
};

/** Zufällige Nachricht für die Art; mit Streak ab 2 Tagen bevorzugt eine Streak-Variante. */
export function pickMessage(kind: ReminderKind, streak: number, random: () => number = Math.random): PushMessage {
  const plain = kind === 'morning' ? MORNING : EVENING;
  const withStreak = kind === 'morning' ? MORNING_STREAK : EVENING_STREAK;
  const pool = streak >= 2 && random() < 0.6 ? withStreak : plain;
  const text = pool[Math.floor(random() * pool.length)] ?? plain[0]!;
  return {
    title: TITLES[kind],
    body: text.replaceAll('{streak}', String(streak)).replaceAll('{next}', String(streak + 1)),
    tag: `reminder-${kind}`,
    url: '/',
  };
}

/** Test-Benachrichtigung aus den Einstellungen. */
export const TEST_MESSAGE: PushMessage = {
  title: '¡Hola! 👋',
  body: 'So sehen deine Erinnerungen aus. Bis morgen früh!',
  tag: 'reminder-test',
  url: '/',
};

/** alle Texte (für Tests) */
export const ALL_TEXTS = { MORNING, MORNING_STREAK, EVENING, EVENING_STREAK };
