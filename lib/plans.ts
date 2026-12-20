import type { PlanId } from '@/lib/types';

export type Plan = { id: PlanId; name: string; monthly: number; yearly: number; calculators: number; runsPerMonth: number; csv: boolean; branding: boolean; blurb: string };

export const PLANS: Record<PlanId, Plan> = {
  starter: { id: 'starter', name: 'Starter', monthly: 15, yearly: 144, calculators: 1, runsPerMonth: 500, csv: false, branding: false, blurb: '1 calculator, 500 calculations a month' },
  pro: { id: 'pro', name: 'Pro', monthly: 39, yearly: 372, calculators: 5, runsPerMonth: 5000, csv: true, branding: true, blurb: '5 calculators, 5,000 calculations a month, CSV export, your logo' },
  business: { id: 'business', name: 'Business', monthly: 99, yearly: 948, calculators: 25, runsPerMonth: 50000, csv: true, branding: true, blurb: 'By arrangement' },
};

export const TRIAL_TEST_RUNS = Number(process.env.TRIAL_TEST_RUNS ?? 3);
export const PREVIEW_DAYS = 14;
