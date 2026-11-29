// POST /api/push/unsubscribe – Erinnerungen für dieses Gerät abbestellen. Body: { endpoint }
import { json, readBody } from '../_lib/http.js';
import { redisStore, subscriptionId } from '../_lib/store.js';

export async function POST(request: Request): Promise<Response> {
  const { endpoint } = await readBody(request);
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) return json({ error: 'ungültige Anfrage' }, 400);
  await redisStore().remove(subscriptionId(endpoint));
  return json({ ok: true });
}
