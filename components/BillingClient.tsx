'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type PlanView = { id: 'starter' | 'pro'; name: string; monthly: number; yearly: number; blurb: string; priceMonth?: string; priceYear?: string };
type Props = {
  plans: PlanView[];
  mode: 'paddle' | 'dev';
  paddleEnv: 'sandbox' | 'production';
  clientToken?: string;
  userId: string;
  email: string;
  current?: { plan: string; interval: string; status: string; cancelAtPeriodEnd: boolean; periodEnd?: string; provider: string };
  doneForYouPrice?: string;
};

type PaddleGlobal = {
  Environment: { set: (e: string) => void };
  Initialize: (o: { token: string; eventCallback?: (e: { name?: string }) => void }) => void;
  Checkout: { open: (o: Record<string, unknown>) => void };
};
declare global { interface Window { Paddle?: PaddleGlobal } }

export default function BillingClient({ plans, mode, paddleEnv, clientToken, userId, email, current, doneForYouPrice }: Props) {
  const router = useRouter();
  const [interval, setInterval_] = useState<'year' | 'month'>('year');
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const ready = useRef(false);

  useEffect(() => {
    if (mode !== 'paddle' || !clientToken || ready.current) return;
    const s = document.createElement('script');
    s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    s.async = true;
    s.onload = () => {
      if (!window.Paddle) return;
      if (paddleEnv === 'sandbox') window.Paddle.Environment.set('sandbox');
      window.Paddle.Initialize({
        token: clientToken,
        eventCallback: (e) => { if (e.name === 'checkout.completed') setWaiting(true); },
      });
      ready.current = true;
    };
    document.body.appendChild(s);
  }, [mode, clientToken, paddleEnv]);

  // After checkout the webhook activates the plan; poll the page until it does.
  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => router.refresh(), 2500);
    const stop = window.setTimeout(() => window.clearInterval(t), 60000);
    return () => { window.clearInterval(t); window.clearTimeout(stop); };
  }, [waiting, router]);

  function buy(p: PlanView) {
    setError('');
    if (mode === 'dev') {
      fetch('/api/billing/dev-activate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: p.id, interval }) })
        .then((r) => (r.ok ? router.refresh() : r.json().then((j) => setError(j.error ?? 'Could not activate.'))));
      return;
    }
    const priceId = interval === 'year' ? p.priceYear : p.priceMonth;
    if (!window.Paddle || !priceId) { setError('Checkout is still loading. Please try again in a moment.'); return; }
    window.Paddle.Checkout.open({ items: [{ priceId, quantity: 1 }], customer: { email }, customData: { user_id: userId }, settings: { displayMode: 'overlay', theme: 'light', successUrl: undefined } });
  }

  function doneForYou() {
    if (!window.Paddle || !doneForYouPrice) return;
    window.Paddle.Checkout.open({ items: [{ priceId: doneForYouPrice, quantity: 1 }], customer: { email }, customData: { user_id: userId } });
  }

  async function portal() {
    const r = await fetch('/api/billing/portal', { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.url) window.location.href = j.url; else setError(j.error ?? 'Could not open billing.');
  }
  async function devCancel() {
    await fetch('/api/billing/dev-activate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cancel: true }) });
    router.refresh();
  }

  return (
    <div className="cols cols-2">
    <div className="pane" data-tour="b-plans">
      {mode === 'dev' && <p className="notice warn">Local development: no payment service is set up, so choosing a plan activates it instantly without paying.</p>}
      {mode === 'paddle' && paddleEnv === 'sandbox' && <p className="notice warn">Sandbox mode: use Paddle&apos;s test card 4242 4242 4242 4242. No real money moves.</p>}
      {waiting && <p className="notice" role="status">Thank you. We are activating your plan…</p>}

      <div className="seg" role="group" aria-label="Billing period" style={{ alignSelf: 'start', width: 'fit-content' }}>
        <button type="button" className="seg-btn" style={{ padding: '0 1rem', fontSize: '.9rem' }} aria-pressed={interval === 'year'} onClick={() => setInterval_('year')}>Yearly · save 20%</button>
        <button type="button" className="seg-btn" style={{ padding: '0 1rem', fontSize: '.9rem' }} aria-pressed={interval === 'month'} onClick={() => setInterval_('month')}>Monthly</button>
      </div>
      <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))' }}>
        {plans.map((p) => (
          <div key={p.id} className="card stack">
            <h3>{p.name}</h3>
            <p><span style={{ fontSize: '2rem', fontWeight: 750 }}>${interval === 'year' ? Math.round(p.yearly / 12) : p.monthly}</span> a month{interval === 'year' ? <span className="muted"> · ${p.yearly} billed yearly</span> : null}</p>
            <p className="muted">{p.blurb}</p>
            <button className="btn btn-primary btn-block" onClick={() => buy(p)} disabled={current?.plan === p.id && current.interval === interval && current.status === 'active'}>
              {current?.plan === p.id && current.interval === interval && current.status === 'active' ? 'Your plan' : `Choose ${p.name}`}
            </button>
            <p className="hint">14-day money-back guarantee.</p>
          </div>
        ))}
      </div>
      {mode === 'paddle' && doneForYouPrice && (
        <div className="card stack">
          <h3>Want us to do it for you?</h3>
          <p className="muted">Send us your Excel file. We set up and check the tool for you.</p>
          <button className="btn" onClick={doneForYou}>Done-for-you setup</button>
        </div>
      )}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
    <aside className="pane" data-tour="b-current">
      {current && (
        <div className="card stack">
          <h2>Your plan</h2>
          <p><strong style={{ textTransform: 'capitalize' }}>{current.plan}</strong> ({current.interval === 'year' ? 'yearly' : 'monthly'}) · <span className="badge">{current.status.replace('_', ' ')}</span></p>
          {current.periodEnd && <p className="muted">{current.cancelAtPeriodEnd ? 'Ends on' : 'Renews on'} {new Date(current.periodEnd).toLocaleDateString()}.</p>}
          {current.status === 'past_due' && <p className="notice warn">Your last payment did not go through. Your tools stay live while we retry. Please update your payment method.</p>}
          <div className="row">
            {current.provider === 'paddle' ? <button className="btn" onClick={portal}>Invoices, payment method, cancel</button> : <button className="btn btn-danger" onClick={devCancel}>Cancel (dev)</button>}
          </div>
        </div>
      )}

      {!current && <div className="card"><div className="card-title"><h2>Your plan</h2></div><p className="muted">You are on the free preview. Pick a plan to make tools live.</p></div>}
    </aside>
    </div>
  );
}
