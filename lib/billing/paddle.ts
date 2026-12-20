// Paddle Billing integration. Sandbox unless NEXT_PUBLIC_PADDLE_ENV=production.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PlanId } from '@/lib/types';
import type { Subscription } from '@/lib/store/types';

export const paddleEnv = (): 'sandbox' | 'production' => (process.env.NEXT_PUBLIC_PADDLE_ENV === 'production' ? 'production' : 'sandbox');
export const paddleApiBase = () => (paddleEnv() === 'production' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com');

/** Real checkout needs the client token and all four plan prices. Anything less = dev mode. */
export function paddleConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN && process.env.PADDLE_API_KEY && priceFor('starter', 'month') && priceFor('pro', 'month'));
}

export type Interval = 'month' | 'year';

export function priceFor(plan: PlanId, interval: Interval): string | undefined {
  const key = `PADDLE_PRICE_${plan.toUpperCase()}_${interval === 'month' ? 'MONTH' : 'YEAR'}`;
  return process.env[key] || undefined;
}

export function planForPrice(priceId: string | undefined): { plan: PlanId; interval: Interval } | null {
  if (!priceId) return null;
  for (const plan of ['starter', 'pro', 'business'] as PlanId[])
    for (const interval of ['month', 'year'] as Interval[]) if (priceFor(plan, interval) === priceId) return { plan, interval };
  return null;
}

export const doneForYouPrice = () => process.env.PADDLE_PRICE_DONE_FOR_YOU || undefined;

/** Verify a `Paddle-Signature` header: `ts=...;h1=...`, h1 = HMAC-SHA256(secret, `${ts}:${rawBody}`). */
export function verifyPaddleSignature(rawBody: string, header: string | null, secret: string, toleranceSec = 300, nowMs = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(';').map((p) => p.split('=') as [string, string]));
  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1 || !/^\d+$/.test(ts)) return false;
  if (Math.abs(nowMs / 1000 - Number(ts)) > toleranceSec) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(`${ts}:${rawBody}`).digest('hex'));
  const got = Buffer.from(h1);
  return want.length === got.length && timingSafeEqual(want, got);
}

type PaddleSubscription = {
  id: string;
  status: 'active' | 'trialing' | 'past_due' | 'paused' | 'canceled';
  customer_id: string;
  custom_data?: { user_id?: string } | null;
  items?: Array<{ price?: { id?: string } }>;
  current_billing_period?: { ends_at?: string } | null;
  scheduled_change?: { action?: string; effective_at?: string } | null;
  canceled_at?: string | null;
};

/** Map a Paddle subscription event payload to our subscription row. userId comes from custom_data or an existing row. */
export function subscriptionFromPaddle(data: PaddleSubscription, userId: string): Subscription | null {
  const priceId = data.items?.[0]?.price?.id;
  const pp = planForPrice(priceId);
  if (!pp) return null;
  const status: Subscription['status'] = data.status === 'canceled' ? 'canceled' : data.status === 'past_due' ? 'past_due' : data.status === 'paused' ? 'expired' : 'active';
  return {
    userId,
    provider: 'paddle',
    plan: pp.plan,
    interval: pp.interval,
    status,
    providerCustomerId: data.customer_id,
    providerSubscriptionId: data.id,
    currentPeriodEnd: data.scheduled_change?.action === 'cancel' ? (data.scheduled_change.effective_at ?? data.current_billing_period?.ends_at ?? undefined) : (data.current_billing_period?.ends_at ?? undefined),
    cancelAtPeriodEnd: data.scheduled_change?.action === 'cancel',
    updatedAt: new Date().toISOString(),
  };
}

export async function paddleFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${paddleApiBase()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.PADDLE_API_KEY}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Paddle ${path} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}
