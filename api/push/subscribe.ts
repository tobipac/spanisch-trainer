// POST /api/push/subscribe – Gerät für Erinnerungen anmelden oder Uhrzeiten ändern.
// Body: { subscription, morning: "07:15" | null, evening: "20:00" | null, timeZone, goalDay?, streak?, previousEndpoint? }
// previousEndpoint: alte Push-Adresse dieses Geräts (iOS hat sie verworfen) → wird hier gelöscht.
import { MAX_SUBSCRIPTIONS } from '../_lib/config.js';
import { json, readBody, readDay, readStreak, readSubscription, readTime, readTimeZone } from '../_lib/http.js';
import { redisStore, subscriptionId } from '../_lib/store.js';

export async function POST(request: Request): Promise<Response> {
  const body = await readBody(request);
  const subscription = readSubscription(body.subscription);
  const morning = readTime(body.morning);
  const evening = readTime(body.evening);
  if (!subscription || morning === undefined || evening === undefined) return json({ error: 'ungültige Anfrage' }, 400);

  const store = redisStore();
  const id = subscriptionId(subscription.endpoint);
  if (typeof body.previousEndpoint === 'string' && body.previousEndpoint !== subscription.endpoint) {
    await store.remove(subscriptionId(body.previousEndpoint));
  }
  const existing = await store.get(id);
  if (!existing && (await store.count()) >= MAX_SUBSCRIPTIONS) return json({ error: 'zu viele Geräte angemeldet' }, 409);

  await store.put(id, {
    ...existing,
    subscription,
    morning,
    evening,
    timeZone: readTimeZone(body.timeZone),
    goalDay: readDay(body.goalDay) ?? existing?.goalDay,
    streak: readStreak(body.streak) ?? existing?.streak,
    updatedAt: Date.now(),
  });
  return json({ ok: true });
}
