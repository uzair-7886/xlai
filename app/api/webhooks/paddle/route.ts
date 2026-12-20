import { store } from '@/lib/store';
import { doneForYouPrice, subscriptionFromPaddle, verifyPaddleSignature } from '@/lib/billing/paddle';
import { sendEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

type Event = { event_id?: string; event_type: string; data: Record<string, unknown> & { id: string; custom_data?: { user_id?: string } | null; customer_id?: string; items?: Array<{ price?: { id?: string } }> } };

export async function POST(req: Request) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: 'Webhook secret not configured' }, { status: 503 });
  const raw = await req.text();
  if (!verifyPaddleSignature(raw, req.headers.get('paddle-signature'), secret)) return Response.json({ error: 'Bad signature' }, { status: 401 });

  let ev: Event;
  try {
    ev = JSON.parse(raw) as Event;
  } catch {
    return Response.json({ error: 'Bad body' }, { status: 400 });
  }

  try {
    if (ev.event_type.startsWith('subscription.')) {
      const existing = await store.getSubscriptionByProviderId(ev.data.id);
      const userId = ev.data.custom_data?.user_id ?? existing?.userId;
      if (!userId) {
        console.warn('[paddle] subscription event without a user', ev.event_type, ev.data.id);
        return Response.json({ ok: true, ignored: 'no user' });
      }
      const sub = subscriptionFromPaddle(ev.data as never, userId);
      if (!sub) {
        console.warn('[paddle] unknown price on', ev.data.id);
        return Response.json({ ok: true, ignored: 'unknown price' });
      }
      await store.putSubscription(sub);
      if (ev.event_type === 'subscription.past_due') {
        const p = await store.getProfile(userId);
        if (p) await sendEmail(p.email, 'Your xlai payment did not go through', 'We could not take your latest payment. Your calculators stay live while we retry. Please update your payment method from your Billing page.');
      }
    } else if (ev.event_type === 'transaction.completed') {
      const dfy = doneForYouPrice();
      const hit = dfy && ev.data.items?.some((i) => i.price?.id === dfy);
      if (hit) {
        const userId = ev.data.custom_data?.user_id;
        const p = userId ? await store.getProfile(userId) : null;
        await store.addSupport({ userId, email: p?.email, kind: 'done_for_you', message: `Done-for-you setup purchased (Paddle transaction ${ev.data.id}).` });
      }
    }
  } catch (e) {
    console.error('[paddle] handler failed', ev.event_type, e);
    return Response.json({ error: 'Handler failed' }, { status: 500 }); // Paddle retries
  }
  return Response.json({ ok: true });
}
