// Fixed-window rate limiter. Upstash Redis (REST) when configured, otherwise in-memory (per instance).
const mem = new Map<string, { n: number; reset: number }>();

export async function rateLimit(key: string, limit: number, windowSec: number): Promise<{ ok: boolean; remaining: number }> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const res = await fetch(`${url}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify([['INCR', key], ['EXPIRE', key, windowSec, 'NX']]),
      });
      const out = (await res.json()) as Array<{ result: number }>;
      const n = out[0]?.result ?? 1;
      return { ok: n <= limit, remaining: Math.max(0, limit - n) };
    } catch {
      // Fail open rather than take the calculators down with the limiter.
      return { ok: true, remaining: limit };
    }
  }
  const now = Date.now();
  const cur = mem.get(key);
  if (!cur || cur.reset < now) {
    mem.set(key, { n: 1, reset: now + windowSec * 1000 });
    if (mem.size > 10_000) for (const [k, v] of mem) if (v.reset < now) mem.delete(k);
    return { ok: true, remaining: limit - 1 };
  }
  cur.n++;
  return { ok: cur.n <= limit, remaining: Math.max(0, limit - cur.n) };
}
