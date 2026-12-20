import { requireAdmin } from '@/lib/auth';
import { store, files } from '@/lib/store';
import { revalidatePath } from 'next/cache';
import { PREVIEW_DAYS } from '@/lib/plans';

export const metadata = { title: 'Admin' };
export const dynamic = 'force-dynamic';

async function extendPreview(formData: FormData) {
  'use server';
  await requireAdmin();
  const id = String(formData.get('id'));
  const c = await store.getCalculator(id);
  if (c) await store.updateCalculator(id, { trialRunsUsed: 0, previewExpiresAt: new Date(Date.now() + PREVIEW_DAYS * 86400_000).toISOString() });
  revalidatePath('/admin');
}
async function setSupportStatus(formData: FormData) {
  'use server';
  await requireAdmin();
  await store.updateSupport(String(formData.get('id')), { status: String(formData.get('status')) as 'open' | 'in_progress' | 'done' });
  revalidatePath('/admin');
}

export default async function Admin() {
  await requireAdmin();
  const [profiles, calcs, support] = await Promise.all([store.listProfiles(), store.listCalculators(), store.listSupport()]);
  const failed = (await Promise.all(calcs.map(async (c) => (await store.listVersions(c.id)).filter((v) => v.status === 'failed').map((v) => ({ c, v }))))).flat();
  const subs = await Promise.all(profiles.map(async (p) => [p.id, await store.getSubscription(p.id)] as const));
  const subOf = new Map(subs);
  const withFile = await Promise.all(support.map(async (s) => ({ s, hasFile: !!(s.fileKey && (await files.get(s.fileKey))) })));
  return (
    <div className="wrap stack" style={{ paddingTop: '1.5rem', paddingBottom: '6rem', maxWidth: '70rem' }}>
      <h1>Admin</h1>
      <section className="card stack">
        <h2>Support requests ({support.filter((s) => s.status !== 'done').length} open)</h2>
        <table className="t"><thead><tr><th>When</th><th>Who</th><th>Kind</th><th>Message</th><th>File</th><th>Status</th></tr></thead>
          <tbody>{withFile.map(({ s, hasFile }) => (
            <tr key={s.id}>
              <td>{new Date(s.createdAt).toLocaleString()}</td><td>{s.email}</td><td>{s.kind === 'done_for_you' ? 'Done-for-you' : 'Help'}</td><td>{s.message}</td>
              <td>{hasFile ? <a href={`/admin/file/${s.id}`}>Download</a> : '-'}</td>
              <td><form action={setSupportStatus} className="row"><input type="hidden" name="id" value={s.id} /><select name="status" defaultValue={s.status} className="input" style={{ minHeight: '2.4rem' }}><option value="open">Open</option><option value="in_progress">In progress</option><option value="done">Done</option></select><button className="btn" style={{ minHeight: '2.4rem' }}>Set</button></form></td>
            </tr>))}</tbody></table>
      </section>
      <section className="card stack">
        <h2>Failed conversions ({failed.length})</h2>
        <table className="t"><thead><tr><th>When</th><th>Tool</th><th>File</th><th>Error</th></tr></thead>
          <tbody>{failed.map(({ c, v }) => <tr key={v.id}><td>{new Date(v.createdAt).toLocaleString()}</td><td>{c.title}</td><td>{v.sourceFilename}</td><td>{v.error}</td></tr>)}</tbody></table>
      </section>
      <section className="card stack">
        <h2>Tools ({calcs.length})</h2>
        <table className="t"><thead><tr><th>Title</th><th>Status</th><th>Owner</th><th>Trial used</th><th /></tr></thead>
          <tbody>{calcs.map((c) => (
            <tr key={c.id}><td>{c.title}</td><td>{c.status}</td><td>{profiles.find((p) => p.id === c.ownerId)?.email}</td><td>{c.trialRunsUsed}</td>
              <td><form action={extendPreview}><input type="hidden" name="id" value={c.id} /><button className="btn" style={{ minHeight: '2.4rem' }}>Extend preview and reset trial</button></form></td></tr>))}</tbody></table>
      </section>
      <section className="card stack">
        <h2>Users ({profiles.length})</h2>
        <table className="t"><thead><tr><th>Email</th><th>Name</th><th>Country</th><th>Plan</th><th>Joined</th></tr></thead>
          <tbody>{profiles.map((p) => { const s = subOf.get(p.id); return <tr key={p.id}><td>{p.email}</td><td>{p.fullName}</td><td>{p.country}</td><td>{s ? `${s.plan} (${s.status})` : '-'}</td><td>{new Date(p.createdAt).toLocaleDateString()}</td></tr>; })}</tbody></table>
      </section>
    </div>
  );
}
