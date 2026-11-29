// Versand über Web Push (VAPID). Schlüssel kommen aus den Umgebungsvariablen von Vercel.
import webpush from 'web-push';
import { PUSH_TTL_SECONDS } from './config.js';
import type { PushMessage } from './messages.js';
import type { PushRecord } from './schedule.js';

/** Ergebnis eines Versands: „gone“ = Gerät hat die Erinnerungen abbestellt, Anmeldung löschen. */
export type SendResult = 'ok' | 'gone' | 'error';
export type Sender = (sub: PushRecord['subscription'], msg: PushMessage) => Promise<SendResult>;

export function webPushSender(env: NodeJS.ProcessEnv = process.env): Sender {
  const publicKey = env.VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error('VAPID-Schlüssel fehlen (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).');
  webpush.setVapidDetails(env.VAPID_SUBJECT ?? 'https://spanisch-trainer-tp.vercel.app', publicKey, privateKey);
  return async (sub, msg) => {
    try {
      await webpush.sendNotification(sub as webpush.PushSubscription, JSON.stringify(msg), { TTL: PUSH_TTL_SECONDS });
      return 'ok';
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      return status === 404 || status === 410 ? 'gone' : 'error';
    }
  };
}
