// POST /api/push/test – sofort eine Test-Benachrichtigung an dieses Gerät. Body: { endpoint }
import { json, readBody } from '../_lib/http.js';
import { TEST_MESSAGE } from '../_lib/messages.js';
import { webPushSender } from '../_lib/send.js';
import { redisStore, subscriptionId } from '../_lib/store.js';

export async function POST(request: Request): Promise<Response> {
  const { endpoint } = await readBody(request);
  if (typeof endpoint !== 'string') return json({ error: 'ungültige Anfrage' }, 400);
  const store = redisStore();
  const id = subscriptionId(endpoint);
  const rec = await store.get(id);
  if (!rec) return json({ error: 'nicht angemeldet' }, 404);
  const result = await webPushSender()(rec.subscription, TEST_MESSAGE);
  if (result === 'gone') await store.remove(id);
  return json({ result }, result === 'ok' ? 200 : 502);
}
