import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { store } from '@/lib/store';
import { planOf } from '@/lib/service';
import { appUrlFromHeaders } from '@/lib/url';
import { PublishControls, SharePanel, SettingsForm, DeleteCalculator } from '@/components/ManageClient';
import UploadForm from '../../new/UploadForm';
import InspectButton from '@/components/InspectButton';

export const metadata = { title: 'My tool' };
export const dynamic = 'force-dynamic';

const STATUS: Record<string, { label: string; cls: string }> = { draft: { label: 'Not ready', cls: 'badge' }, preview: { label: 'Preview, only you can see it', cls: 'badge badge-warn' }, published: { label: 'Live', cls: 'badge badge-ok' }, unpublished: { label: 'Off', cls: 'badge' } };

export default async function Manage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const { saved } = await searchParams;
  const calc = await store.getCalculator(id);
  if (!calc || calc.ownerId !== user.id) notFound();
  const [versions, plan, base] = await Promise.all([store.listVersions(id), planOf(user.id), appUrlFromHeaders()]);
  const latest = versions[0];
  const ready = versions.find((v) => v.status === 'ready');
  const live = calc.liveVersionId ? versions.find((v) => v.id === calc.liveVersionId) : undefined;
  const shown = live ?? ready;
  const mr = shown?.matchReport;
  const url = `${base}/c/${calc.slug}`;
  const runs = await store.listRuns(id, { limit: 1 });
  const findings = shown?.preflight?.findings.filter((f) => f.severity !== 'info') ?? [];
  const infos = shown?.preflight?.findings.filter((f) => f.severity === 'info') ?? [];


  const st = STATUS[calc.status];
  const overrideCount = Object.keys(shown?.config?.overrides ?? {}).length;
  return (
    <div className="screen dense manage">
      <p className="muted" style={{ fontSize: '.875rem' }}><Link href="/app">Tools</Link> / {calc.title}</p>
      <div className="page-head">
        <div className="row" style={{ gap: '.75rem' }}>
          <h1>{calc.title}</h1>
          <span className={st.cls}>{st.label}</span>
        </div>
        {shown && (
          <div className="row" data-tour="m-open">
            {shown.config && <InspectButton calculatorId={id} versionId={shown.id} inputCells={shown.config.inputs.filter((i) => i.enabled).map((i) => i.cell)} outputs={shown.config.outputs.filter((o) => o.enabled).map((o) => ({ label: o.label, cell: o.cell }))} />}
            <Link className="btn" href={`/app/c/${id}/review?version=${shown.id}`}>Edit boxes and results</Link>
            <Link className="btn btn-primary" href={`/c/${calc.slug}`} target="_blank">Open tool</Link>
          </div>
        )}
      </div>
      {saved && <p className="notice" role="status"><span className="ok">Saved.</span> Try your tool, then make it live when you are happy.</p>}

      {latest?.status === 'failed' && (
        <div className="notice block stack">
          <p className="err">Your latest file could not be used. {latest.error}</p>
          <p>The tool is still using your previous file.</p>
        </div>
      )}
      {!shown && <p className="notice block">No version of this tool is ready yet. Upload your file again below.</p>}

      <section className="card strip">
        <div data-tour="m-golive">
          <p className="k">Publishing</p>
          <p className="v">{calc.status === 'published' ? 'Live' : calc.status === 'preview' ? 'Preview' : calc.status === 'unpublished' ? 'Off' : 'Not ready'}</p>
          {shown && <PublishControls id={id} status={calc.status} hasPlan={!!plan} plansUrl="/app/billing" />}
        </div>
        {mr && (
          <div data-tour="m-match">
            <p className="k">Match Check</p>
            <p className="v">{mr.matched}<span className="of"> / {mr.total}</span> {mr.total > 0 && mr.matched === mr.total ? <span className="badge badge-ok">Verified</span> : <span className="badge badge-warn">Review</span>}</p>
            <p className="sub">Shown to visitors: {mr.answersMatched} of {mr.answersTotal} verified</p>
            {overrideCount > 0 && <p className="sub" style={{ color: 'var(--warn)' }}>{overrideCount} fixed value{overrideCount === 1 ? '' : 's'} overridden</p>}
          </div>
        )}
        <div data-tour="m-records">
          <p className="k">Records</p>
          <p className="v">{runs.total.toLocaleString()}</p>
          <p className="sub"><Link href={`/app/c/${id}/records`}>View records</Link>{plan?.csv && <> · <a href={`/api/calculators/${id}/runs.csv`}>Export CSV</a></>}</p>
        </div>
        <div>
          <p className="k">Excel file</p>
          <p className="v">{shown ? `Version ${shown.versionNo}` : 'None'}</p>
          <p className="sub">{shown?.sourceFilename ?? 'Upload a file below'}</p>
        </div>
      </section>

      <div className="cols cols-2 cols-manage">
        <div className="pane">
          <section className="card settings" data-tour="m-settings">
            <div className="card-title"><h2>Settings</h2></div>
            <SettingsForm id={id} title={calc.title} slug={calc.slug} saveMode={calc.saveMode} color={calc.branding.color ?? ''} hideBadge={!!calc.branding.hideBadge} contactEmail={calc.branding.contactEmail ?? ''} brandingAllowed={!!plan?.branding} />
          </section>
          <section className="card danger-zone">
            <div><h2>Delete tool</h2><p className="muted">Removes it and all its saved records for good.</p></div>
            <DeleteCalculator id={id} slug={calc.slug} />
          </section>
        </div>
        <aside className="pane">
          {calc.status === 'published' && (
            <section className="card stack">
              <div className="card-title" style={{ marginBottom: 0 }}><h2>Share</h2></div>
              <SharePanel url={url} slug={calc.slug} title={calc.title} />
            </section>
          )}

          {mr && (mr.noCachedValue > 0 || mr.mismatched.length > 0 || findings.length > 0 || infos.length > 0) && (
            <section className="card stack">
              <div className="card-title" style={{ marginBottom: 0 }}><h2>Match Check details</h2></div>
              {mr.noCachedValue > 0 && <p className="notice warn">{mr.noCachedValue} formulas were never calculated in Excel. Open the file in Excel, press Save, and upload it again for a full check.</p>}
              {mr.mismatched.length > 0 && (
                <details open>
                  <summary style={{ cursor: 'pointer' }}>{mr.total - mr.matched} results differ from your Excel</summary>
                  <div className="table-wrap" style={{ marginTop: '.5rem' }}>
                    <table className="t"><thead><tr><th>Cell</th><th>Excel says</th><th>We got</th></tr></thead>
                      <tbody>{mr.mismatched.map((m) => <tr key={m.cell}><td>{m.cell}</td><td>{m.excel}</td><td>{m.ours}</td></tr>)}</tbody></table>
                  </div>
                  {mr.mismatchedTruncated && <p className="hint">More are not listed.</p>}
                  <p className="hint">Match Check compares your file as saved. It is a strong check, not a guarantee for every possible input. Try a few numbers you know the result for.</p>
                </details>
              )}
              {findings.length > 0 && (
                <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
                  {findings.map((f, i) => <li key={i} className={`notice ${f.severity === 'block' ? 'block' : 'warn'}`}>{f.message}{f.where ? <span className="muted"> ({f.where})</span> : null}</li>)}
                </ul>
              )}
              {infos.length > 0 && <p className="hint">{infos.map((f) => f.message).join(' ')}</p>}
            </section>
          )}

          <section className="card stack">
            <div className="card-title" style={{ marginBottom: 0 }}><h2>Versions</h2></div>
            <UploadForm calculatorId={id} compact />
            <div className="table-wrap fit" style={{ boxShadow: 'none' }}>
              <table className="t"><colgroup><col style={{ width: "2.2rem" }} /><col /><col style={{ width: "4.6rem" }} /><col style={{ width: "5.6rem" }} /></colgroup><thead><tr><th>#</th><th>File</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>{versions.map((v) => <tr key={v.id}><td>{v.versionNo}</td><td className="muted ell" title={v.sourceFilename}>{v.sourceFilename}</td><td>{v.status === 'ready' ? (v.id === calc.liveVersionId ? 'Live' : 'Ready') : v.status === 'failed' ? 'Failed' : 'Processing'}</td><td className="muted">{new Date(v.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>
            </div>
            {calc.status === 'published' && ready && ready.id !== calc.liveVersionId && (
              <div>
                <p className="hint" style={{ marginBottom: '.5rem' }}>A newer file is ready. Switch to it when you are happy.</p>
                <PublishControls id={id} status="preview" hasPlan={!!plan} plansUrl="/app/billing" />
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
