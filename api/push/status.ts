// POST /api/push/status – die App meldet Tagesziel (Lerntag) und Streak. Body: { endpoint, goalDay?, streak? }
// Nur diese beiden Werte verlassen das Gerät; Wörter und Lernstand bleiben lokal.
import { json, readBody, readDay, readStreak } from '../_lib/http.js';
import { redisStore, subscriptionId } from '../_lib/store.js';

export async function POST(request: Request): Promise<Response> {
  const body = await readBody(request);
  if (typeof body.endpoint !== 'string') return json({ error: 'ungültige Anfrage' }, 400);
  const store = redisStore();
  const id = subscriptionId(body.endpoint);
  const rec = await store.get(id);
  if (!rec) return json({ error: 'nicht angemeldet' }, 404);
  await store.put(id, {
    ...rec,
    goalDay: readDay(body.goalDay) ?? rec.goalDay,
    streak: readStreak(body.streak) ?? rec.streak,
    updatedAt: Date.now(),
  });
  return json({ ok: true });
}
