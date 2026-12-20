import { apiUser, handle, readJson } from '@/lib/api';
import { store } from '@/lib/store';
import { paddleConfigured } from '@/lib/billing/paddle';
import { PLANS } from '@/lib/plans';
import { UserError } from '@/lib/service';
import type { PlanId } from '@/lib/types';

/** Local development only: pretend a purchase happened. Disabled in production and whenever Paddle is configured. */
export const POST = handle(async (req) => {
  if (process.env.NODE_ENV === 'production' || paddleConfigured()) throw new UserError('Not available.', 404);
  const user = await apiUser();
  const b = await readJson<{ plan?: PlanId; interval?: 'month' | 'year'; cancel?: boolean }>(req);
  if (b.cancel) {
    const cur = await store.getSubscription(user.id);
    if (cur) await store.putSubscription({ ...cur, status: 'canceled', cancelAtPeriodEnd: true, updatedAt: new Date().toISOString() });
    return Response.json({ ok: true });
  }
  if (!b.plan || !PLANS[b.plan]) throw new UserError('Unknown plan.');
  const end = new Date(Date.now() + (b.interval === 'year' ? 365 : 30) * 86400_000).toISOString();
  await store.putSubscription({ userId: user.id, provider: 'dev', plan: b.plan, interval: b.interval === 'year' ? 'year' : 'month', status: 'active', currentPeriodEnd: end, cancelAtPeriodEnd: false, updatedAt: new Date().toISOString() });
  return Response.json({ ok: true });
});
