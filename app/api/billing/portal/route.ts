import { apiUser, handle } from '@/lib/api';
import { store } from '@/lib/store';
import { paddleConfigured, paddleFetch } from '@/lib/billing/paddle';
import { UserError } from '@/lib/service';

/** Paddle customer portal: invoices, payment method, cancel, switch plan. */
export const POST = handle(async () => {
  const user = await apiUser();
  if (!paddleConfigured()) throw new UserError('The billing portal is not available in local mode.', 404);
  const sub = await store.getSubscription(user.id);
  if (!sub?.providerCustomerId) throw new UserError('No subscription found.', 404);
  const out = await paddleFetch<{ data: { urls: { general: { overview: string } } } }>(`/customers/${sub.providerCustomerId}/portal-sessions`, {
    method: 'POST',
    body: JSON.stringify(sub.providerSubscriptionId ? { subscription_ids: [sub.providerSubscriptionId] } : {}),
  });
  return Response.json({ url: out.data.urls.general.overview });
});
