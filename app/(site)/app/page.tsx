import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { store } from '@/lib/store';
import { planOf } from '@/lib/service';
import ProfileBanner from './ProfileBanner';
import UploadForm from './new/UploadForm';
import { DemoButton } from '@/components/DemoPlayer';

export const metadata = { title: 'Tools' };
export const dynamic = 'force-dynamic';

const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: 'Not ready', cls: 'badge' },
  preview: { label: 'Preview', cls: 'badge badge-warn' },
  published: { label: 'Live', cls: 'badge badge-ok' },
  unpublished: { label: 'Off', cls: 'badge' },
};

export default async function Dashboard() {
  const user = await requireUser();
  const [calcs, plan, used] = await Promise.all([store.listCalculators(user.id), planOf(user.id), store.getUsage(user.id)]);
  const totals = await Promise.all(calcs.map((c) => store.listRuns(c.id, { limit: 1 }).then((r) => r.total)));
  const live = calcs.filter((c) => c.status === 'published').length;
  const pct = plan ? Math.min(100, Math.round((used / plan.runsPerMonth) * 100)) : 0;

  return (
    <div className="screen dense">
      {!user.fullName && <ProfileBanner />}
      <div className="page-head">
        <div className="row"><h1>Tools</h1><DemoButton /></div>
        <div className="kpis" data-tour="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(9rem, 1fr))', flex: '0 1 38rem' }}>
          <div className="card kpi"><div className="k">Plan</div><div className="v">{plan ? plan.name : 'Free preview'}</div></div>
          <div className="card kpi"><div className="k">Live</div><div className="v">{live}{plan ? <span className="muted" style={{ fontSize: '.9rem', fontWeight: 500 }}> / {plan.calculators}</span> : null}</div></div>
          <div className="card kpi">
            <div className="k">Calculations / month</div>
            <div className="v">{used.toLocaleString()}{plan ? <span className="muted" style={{ fontSize: '.9rem', fontWeight: 500 }}> / {plan.runsPerMonth.toLocaleString()}</span> : null}</div>
            {plan && <div className="meter" aria-hidden><i style={{ width: `${pct}%` }} /></div>}
          </div>
        </div>
      </div>

      <div className="cols cols-2">
        <section className="pane pane-fill" aria-label="Your tools" data-tour="calcs">
          {calcs.length > 0 ? (
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>Name</th><th>Status</th><th style={{ textAlign: 'right' }}>Records</th><th>Updated</th><th /></tr></thead>
                <tbody>
                  {calcs.map((c, i) => (
                    <tr key={c.id}>
                      <td><Link href={`/app/c/${c.id}`} style={{ fontWeight: 600, color: 'var(--fg)' }}>{c.title}</Link><div className="muted" style={{ fontSize: '.8rem' }}>/c/{c.slug}</div></td>
                      <td><span className={STATUS[c.status].cls}>{STATUS[c.status].label}</span></td>
                      <td style={{ textAlign: 'right' }}>{totals[i].toLocaleString()}</td>
                      <td className="muted">{new Date(c.updatedAt).toLocaleDateString()}</td>
                      <td style={{ textAlign: 'right' }}><Link href={`/app/c/${c.id}`} className="btn" style={{ minHeight: '2.1rem', padding: '.25rem .8rem' }}>Open</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card empty">
              <h2>No tools yet</h2>
              <p className="muted">Upload an Excel file on the right to create your first one.</p>
            </div>
          )}
          {!plan && <p className="notice" style={{ marginTop: '1rem' }}>You are on the free preview. <Link href="/app/billing">Choose a plan</Link> when you are ready to go live.</p>}
        </section>
        <aside className="pane" aria-label="New tool" data-tour="upload">
          <div className="card stack">
            <div className="card-title" style={{ marginBottom: 0 }}><h2>New tool</h2></div>
            <UploadForm />
          </div>
        </aside>
      </div>
    </div>
  );
}
