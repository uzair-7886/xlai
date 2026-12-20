import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { store } from '@/lib/store';
import { planOf } from '@/lib/service';
import { formatValue } from '@/lib/format';

export const metadata = { title: 'Records' };
export const dynamic = 'force-dynamic';
const PAGE = 25;

type SP = { q?: string; from?: string; to?: string; all?: string; page?: string };

export default async function Records({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const calc = await store.getCalculator(id);
  if (!calc || calc.ownerId !== user.id) notFound();
  const plan = await planOf(user.id);
  const page = Math.max(1, Number(sp.page) || 1);
  const savedOnly = sp.all !== '1';
  const { rows, total } = await store.listRuns(id, { q: sp.q, from: sp.from, to: sp.to, savedOnly, offset: (page - 1) * PAGE, limit: PAGE });
  const version = (calc.liveVersionId && (await store.getVersion(calc.liveVersionId))) || (await store.listVersions(id))[0];
  const mainOut = version?.config?.outputs.find((o) => o.enabled && o.main) ?? version?.config?.outputs.find((o) => o.enabled);
  const qs = (over: Partial<SP>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...over })) if (v) p.set(k, String(v));
    return `?${p.toString()}`;
  };
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <div className="screen dense">
      <p className="muted" style={{ fontSize: '.875rem' }}><Link href="/app">Tools</Link> / <Link href={`/app/c/${id}`}>{calc.title}</Link> / Records</p>
      <div className="page-head">
        <h1>Records</h1>
        {plan?.csv ? <a className="btn" href={`/api/calculators/${id}/runs.csv`}>Export CSV</a> : <span className="hint">CSV export is on the Pro plan.</span>}
      </div>
      <form className="card" data-tour="rec-filters" method="get" style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem 1rem', alignItems: 'end' }}>
        <div style={{ flex: '2 1 14rem' }}><label className="label" htmlFor="q">Search</label><input id="q" name="q" className="input" placeholder="Name, phone or reference" defaultValue={sp.q} /></div>
        <div><label className="label" htmlFor="from">From</label><input id="from" name="from" type="date" className="input" defaultValue={sp.from} /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" name="to" type="date" className="input" defaultValue={sp.to} /></div>
        <label className="check" style={{ minHeight: '2.5rem' }}><input type="checkbox" name="all" value="1" defaultChecked={!savedOnly} /> Include unsaved results</label>
        <button className="btn btn-primary">Apply</button>
      </form>
      <div className="cols">
        <section className="pane pane-fill" aria-label="Records" data-tour="rec-table">
          {rows.length === 0 ? <div className="card empty"><h2>No records</h2><p className="muted">Saved results appear here.</p></div> : (
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>Ref</th><th>Date</th><th>Name</th><th>{mainOut?.label ?? 'Result'}</th><th /></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>#{r.referenceNo}</td>
                      <td className="muted">{new Date(r.createdAt).toLocaleString()}</td>
                      <td>{r.contactName ?? <span className="muted">{r.saved ? '' : 'Not saved'}</span>}{r.contactPhone ? <div className="muted" style={{ fontSize: '.8rem' }}>{r.contactPhone}</div> : null}</td>
                      <td style={{ fontWeight: 600 }}>{mainOut ? (r.outputs[mainOut.id] === null || r.outputs[mainOut.id] === undefined ? 'Not available' : formatValue(r.outputs[mainOut.id] as number | string | boolean, mainOut.format)) : ''}</td>
                      <td style={{ textAlign: 'right' }}><Link href={`/app/c/${id}/records/${r.referenceNo}`}>Open</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      <nav className="row" aria-label="Pages" style={{ justifyContent: 'space-between' }}>
        <span className="muted" style={{ fontSize: '.875rem' }}>Page {page} of {pages} · {total.toLocaleString()} record{total === 1 ? '' : 's'}</span>
        <span className="row">
          {page > 1 && <Link className="btn" href={qs({ page: String(page - 1) })}>Newer</Link>}
          {page < pages && <Link className="btn" href={qs({ page: String(page + 1) })}>Older</Link>}
        </span>
      </nav>
    </div>
  );
}
