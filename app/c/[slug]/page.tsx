import type { Metadata } from 'next';
import { currentUser } from '@/lib/auth';
import { store } from '@/lib/store';
import { planOf } from '@/lib/service';
import { TRIAL_TEST_RUNS } from '@/lib/plans';
import { toPublicConfig } from '@/lib/public';
import CalculatorForm from '@/components/CalculatorForm';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const calc = await store.getCalculatorBySlug((await params).slug);
  return { title: calc && calc.status === 'published' ? calc.title : 'Tool' };
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="wrap stack" style={{ maxWidth: '36rem', paddingTop: '3rem' }}>
      <h1>{title}</h1>
      <p className="muted">{body}</p>
    </div>
  );
}

export default async function PublicCalculator({ params }: Props) {
  const { slug } = await params;
  const calc = await store.getCalculatorBySlug(slug);
  const user = await currentUser();
  const isOwner = !!calc && !!user && user.id === calc.ownerId;
  if (!calc || (calc.status !== 'published' && !isOwner)) return <Message title="This tool is not published yet." body="If you were sent this link, please ask the person who shared it." />;
  if (calc.status !== 'published' && calc.status !== 'preview') return <Message title="This tool is switched off." body="Switch it on again from your dashboard." />;

  const plan = await planOf(calc.ownerId);
  if (calc.status === 'published' && !plan) return <Message title="This tool is temporarily unavailable." body="Please try again later." />;

  const versions = await store.listVersions(calc.id);
  const version = calc.status === 'published' && calc.liveVersionId ? versions.find((v) => v.id === calc.liveVersionId) : versions.find((v) => v.status === 'ready');
  if (!version?.config) return <Message title="This tool is not ready yet." body="Please check back soon." />;

  const preview = calc.status === 'preview'
    ? { trialRemaining: plan ? null : Math.max(0, TRIAL_TEST_RUNS - calc.trialRunsUsed), plansUrl: '/app/billing' }
    : undefined;
  return (
    <CalculatorForm
      slug={calc.slug}
      title={calc.title}
      description={calc.description}
      config={toPublicConfig(version.config)}
      saveMode={calc.saveMode}
      preview={preview}
      color={plan?.branding ? calc.branding.color : undefined}
      hideBadge={plan?.branding ? calc.branding.hideBadge : false}
      contactEmail={calc.branding.contactEmail}
    />
  );
}
