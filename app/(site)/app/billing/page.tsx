import { requireUser } from '@/lib/auth';
import { store } from '@/lib/store';
import { PLANS } from '@/lib/plans';
import { doneForYouPrice, paddleConfigured, paddleEnv, priceFor } from '@/lib/billing/paddle';
import BillingClient from '@/components/BillingClient';

export const metadata = { title: 'Billing' };
export const dynamic = 'force-dynamic';

export default async function Billing() {
  const user = await requireUser();
  const sub = await store.getSubscription(user.id);
  const configured = paddleConfigured();
  const plans = (['starter', 'pro'] as const).map((id) => ({ id, name: PLANS[id].name, monthly: PLANS[id].monthly, yearly: PLANS[id].yearly, blurb: PLANS[id].blurb, priceMonth: priceFor(id, 'month'), priceYear: priceFor(id, 'year') }));
  return (
    <div className="screen dense">
      <div className="page-head"><h1>Billing</h1></div>
      <BillingClient
        plans={plans}
        mode={configured ? 'paddle' : 'dev'}
        paddleEnv={paddleEnv()}
        clientToken={process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN}
        userId={user.id}
        email={user.email}
        doneForYouPrice={doneForYouPrice()}
        current={sub ? { plan: sub.plan, interval: sub.interval, status: sub.status, cancelAtPeriodEnd: sub.cancelAtPeriodEnd, periodEnd: sub.currentPeriodEnd, provider: sub.provider } : undefined}
      />
    </div>
  );
}
