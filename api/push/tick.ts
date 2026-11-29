// GET /api/push/tick – vom Taktgeber (cron-job.org) alle 5 Minuten aufgerufen.
// Geschützt durch CRON_SECRET: Header „Authorization: Bearer <secret>“ oder ?key=<secret>.
import { timingSafeEqual } from 'node:crypto';
import { json } from '../_lib/http.js';
import { webPushSender } from '../_lib/send.js';
import { redisStore } from '../_lib/store.js';
import { runTick } from '../_lib/tick.js';

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const given = header ?? new URL(request.url).searchParams.get('key') ?? '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request): Promise<Response> {
  if (!authorized(request)) return json({ error: 'nicht berechtigt' }, 401);
  const report = await runTick(redisStore(), webPushSender(), new Date());
  return json(report);
}

export const GET = handle;
export const POST = handle;
