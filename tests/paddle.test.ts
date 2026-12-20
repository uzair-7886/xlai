import { beforeAll, describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { planForPrice, subscriptionFromPaddle, verifyPaddleSignature } from '@/lib/billing/paddle';

const secret = 'pdl_ntfset_test_secret';
const body = JSON.stringify({ event_type: 'subscription.created', data: { id: 'sub_1' } });
const sign = (ts: number, b = body, s = secret) => `ts=${ts};h1=${createHmac('sha256', s).update(`${ts}:${b}`).digest('hex')}`;

describe('Paddle webhook signature', () => {
  const now = 1_800_000_000_000;
  const ts = now / 1000;
  it('accepts a correct signature', () => expect(verifyPaddleSignature(body, sign(ts), secret, 300, now)).toBe(true));
  it('rejects a tampered body', () => expect(verifyPaddleSignature(`${body} `, sign(ts), secret, 300, now)).toBe(false));
  it('rejects the wrong secret', () => expect(verifyPaddleSignature(body, sign(ts, body, 'other'), secret, 300, now)).toBe(false));
  it('rejects a replay outside the tolerance', () => expect(verifyPaddleSignature(body, sign(ts - 3600), secret, 300, now)).toBe(false));
  it('rejects missing or malformed headers', () => {
    expect(verifyPaddleSignature(body, null, secret, 300, now)).toBe(false);
    expect(verifyPaddleSignature(body, 'nonsense', secret, 300, now)).toBe(false);
    expect(verifyPaddleSignature(body, `ts=${ts};h1=`, secret, 300, now)).toBe(false);
    expect(verifyPaddleSignature(body, sign(ts), '', 300, now)).toBe(false);
  });
});

describe('Paddle subscription mapping', () => {
  beforeAll(() => {
    process.env.PADDLE_PRICE_STARTER_MONTH = 'pri_sm';
    process.env.PADDLE_PRICE_STARTER_YEAR = 'pri_sy';
    process.env.PADDLE_PRICE_PRO_MONTH = 'pri_pm';
    process.env.PADDLE_PRICE_PRO_YEAR = 'pri_py';
  });
  const base = { id: 'sub_1', customer_id: 'ctm_1', current_billing_period: { ends_at: '2027-01-01T00:00:00Z' } };
  it('maps prices to plan and interval', () => {
    expect(planForPrice('pri_py')).toEqual({ plan: 'pro', interval: 'year' });
    expect(planForPrice('pri_sm')).toEqual({ plan: 'starter', interval: 'month' });
    expect(planForPrice('pri_unknown')).toBeNull();
  });
  it('active subscription', () => {
    const s = subscriptionFromPaddle({ ...base, status: 'active', items: [{ price: { id: 'pri_sy' } }] }, 'u1');
    expect(s).toMatchObject({ userId: 'u1', plan: 'starter', interval: 'year', status: 'active', cancelAtPeriodEnd: false, providerSubscriptionId: 'sub_1', currentPeriodEnd: '2027-01-01T00:00:00Z' });
  });
  it('cancellation scheduled for period end keeps access until then', () => {
    const s = subscriptionFromPaddle({ ...base, status: 'active', items: [{ price: { id: 'pri_pm' } }], scheduled_change: { action: 'cancel', effective_at: '2026-12-01T00:00:00Z' } }, 'u1');
    expect(s).toMatchObject({ status: 'active', cancelAtPeriodEnd: true, currentPeriodEnd: '2026-12-01T00:00:00Z' });
  });
  it('past_due and canceled', () => {
    expect(subscriptionFromPaddle({ ...base, status: 'past_due', items: [{ price: { id: 'pri_pm' } }] }, 'u1')?.status).toBe('past_due');
    expect(subscriptionFromPaddle({ ...base, status: 'canceled', items: [{ price: { id: 'pri_pm' } }] }, 'u1')?.status).toBe('canceled');
  });
  it('unknown price is ignored, not guessed', () => {
    expect(subscriptionFromPaddle({ ...base, status: 'active', items: [{ price: { id: 'pri_other' } }] }, 'u1')).toBeNull();
  });
});
