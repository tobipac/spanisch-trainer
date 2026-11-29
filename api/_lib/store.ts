// Speicher der Push-Anmeldungen in Upstash Redis über dessen REST-Schnittstelle (ohne Zusatzpaket).
// Zugangsdaten setzt die Vercel-Integration „Upstash Redis“ als Umgebungsvariablen.
import { createHash } from 'node:crypto';
import type { PushRecord } from './schedule.js';

export interface PushStore {
  list(): Promise<Array<{ id: string; rec: PushRecord }>>;
  get(id: string): Promise<PushRecord | null>;
  put(id: string, rec: PushRecord): Promise<void>;
  remove(id: string): Promise<void>;
  count(): Promise<number>;
}

const SET_KEY = 'push:subs';
const recKey = (id: string) => `push:sub:${id}`;

/** Kurze, stabile ID aus der Push-Adresse (die Adresse selbst ist nur dem Gerät bekannt). */
export const subscriptionId = (endpoint: string) => createHash('sha256').update(endpoint).digest('hex').slice(0, 32);

export function redisStore(env: NodeJS.ProcessEnv = process.env): PushStore {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Upstash Redis ist nicht eingerichtet (KV_REST_API_URL / KV_REST_API_TOKEN fehlen).');

  const cmd = async (...args: (string | number)[]): Promise<unknown> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const data = (await res.json()) as { result?: unknown; error?: string };
    if (!res.ok || data.error) throw new Error(`Redis: ${data.error ?? res.status}`);
    return data.result;
  };

  const get = async (id: string) => {
    const raw = (await cmd('GET', recKey(id))) as string | null;
    return raw ? (JSON.parse(raw) as PushRecord) : null;
  };

  return {
    get,
    async list() {
      const ids = ((await cmd('SMEMBERS', SET_KEY)) as string[] | null) ?? [];
      const recs = await Promise.all(ids.map(async (id) => ({ id, rec: await get(id) })));
      return recs.filter((r): r is { id: string; rec: PushRecord } => r.rec !== null);
    },
    async put(id, rec) {
      await cmd('SET', recKey(id), JSON.stringify(rec));
      await cmd('SADD', SET_KEY, id);
    },
    async remove(id) {
      await cmd('DEL', recKey(id));
      await cmd('SREM', SET_KEY, id);
    },
    async count() {
      return Number(await cmd('SCARD', SET_KEY));
    },
  };
}
