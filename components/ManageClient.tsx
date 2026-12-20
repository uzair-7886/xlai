'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; j: Record<string, unknown> }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { ok: res.ok, j: await res.json().catch(() => ({})) };
}

export function PublishControls({ id, status, hasPlan, plansUrl }: { id: string; status: string; hasPlan: boolean; plansUrl: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go(action: 'publish' | 'unpublish') {
    if (action === 'unpublish' && !confirm('People with the link will not be able to use this tool. Switch it off?')) return;
    setBusy(true); setError('');
    const r = await call(`/api/calculators/${id}/${action}`, 'POST');
    setBusy(false);
    if (!r.ok) setError(String(r.j.error ?? 'Something went wrong.'));
    else router.refresh();
  }
  return (
    <div className="stack">
      {status === 'published' ? (
        <button className="btn btn-danger" disabled={busy} onClick={() => go('unpublish')}>Switch this tool off</button>
      ) : hasPlan ? (
        <button className="btn btn-primary" disabled={busy} onClick={() => go('publish')}>{busy ? 'Making it live…' : 'Make my tool live'}</button>
      ) : (
        <a className="btn btn-primary" href={plansUrl}>Choose a plan to make it live</a>
      )}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

export function SharePanel({ url, slug, title }: { url: string; slug: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const text = `${title}: ${url}`;
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt('Copy this link:', url); }
  }
  const embed = `<iframe src="${url}" title="${title.replaceAll('"', '&quot;')}" style="width:100%;max-width:640px;height:900px;border:0"></iframe>`;
  return (
    <div className="stack">
      <div className="row">
        <input className="input" readOnly value={url} aria-label="Your tool link" style={{ flex: '1 1 16rem' }} onFocus={(e) => e.currentTarget.select()} />
        <button className="btn btn-primary" onClick={copy}>{copied ? 'Copied ✔' : 'Copy link'}</button>
      </div>
      <div className="row">
        <a className="btn" href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`}>Email it</a>
        <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">WhatsApp</a>
        <a className="btn" href={`sms:?&body=${encodeURIComponent(text)}`}>Text message</a>
        <a className="btn" href={`/api/c/${slug}/qr`} download={`${slug}-qr.png`}>Download QR code</a>
      </div>
      <details>
        <summary style={{ cursor: 'pointer' }}>Put it on your own website</summary>
        <textarea className="input" readOnly rows={3} value={embed} onFocus={(e) => e.currentTarget.select()} aria-label="Embed code" style={{ marginTop: '.5rem', fontFamily: 'monospace', fontSize: '.85rem' }} />
      </details>
    </div>
  );
}

type SettingsProps = { id: string; title: string; slug: string; saveMode: string; color: string; hideBadge: boolean; contactEmail: string; brandingAllowed: boolean };
export function SettingsForm(p: SettingsProps) {
  const router = useRouter();
  const [v, setV] = useState({ title: p.title, slug: p.slug, saveMode: p.saveMode, color: p.color, hideBadge: p.hideBadge, contactEmail: p.contactEmail });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr('');
    const r = await call(`/api/calculators/${p.id}`, 'PATCH', {
      title: v.title, slug: v.slug, saveMode: v.saveMode,
      branding: p.brandingAllowed ? { color: v.color || undefined, hideBadge: v.hideBadge, contactEmail: v.contactEmail } : { contactEmail: v.contactEmail },
    });
    if (!r.ok) setErr(String(r.j.error ?? 'Could not save.')); else { setMsg('Saved.'); router.refresh(); }
  }
  return (
    <form onSubmit={save}>
      <div className="set-sec">
        <div className="set-side"><h3>General</h3><p>Name and web address of your tool.</p></div>
        <div className="form-grid-2">
          <div><label className="label" htmlFor="s-title">Name</label><input id="s-title" className="input" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
          <div>
            <label className="label" htmlFor="s-slug">Web address</label>
            <div className="ig"><span className="ig-addon start">/c/</span><input id="s-slug" className="input" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} /></div>
          </div>
          <p className="hint full">Letters, numbers and dashes. Changing the address breaks links you already shared.</p>
        </div>
      </div>
      <div className="set-sec">
        <div className="set-side"><h3>Visitors</h3><p>What people can do after they calculate.</p></div>
        <div className="form-grid-2">
          <div>
            <label className="label" htmlFor="s-save">Saving results</label>
            <select id="s-save" className="input" value={v.saveMode} onChange={(e) => setV({ ...v, saveMode: e.target.value })}>
              <option value="optional">Visitors can save their result</option>
              <option value="required">Visitors must add name and phone or email</option>
              <option value="off">Do not ask visitors to save</option>
            </select>
          </div>
          <div><label className="label" htmlFor="s-mail">Contact email</label><input id="s-mail" className="input" type="email" placeholder="Optional, shown to visitors" value={v.contactEmail} onChange={(e) => setV({ ...v, contactEmail: e.target.value })} /></div>
        </div>
      </div>
      <div className="set-sec">
        <div className="set-side"><h3>Branding</h3><p>Colour and the “Made with xlai” badge.</p></div>
        {p.brandingAllowed ? (
          <div className="form-grid-2">
            <div><label className="label" htmlFor="s-color">Brand colour</label><input id="s-color" type="color" value={v.color || '#0f7a4a'} onChange={(e) => setV({ ...v, color: e.target.value })} style={{ width: '3.5rem', height: '2.5rem', border: '1px solid var(--line-strong)', borderRadius: '.5rem', padding: 2, background: '#fff' }} /></div>
            <label className="check" style={{ alignSelf: 'end', minHeight: '2.5rem' }}><input type="checkbox" checked={v.hideBadge} onChange={(e) => setV({ ...v, hideBadge: e.target.checked })} /> Hide “Made with xlai”</label>
          </div>
        ) : <p className="hint" style={{ margin: 0, alignSelf: 'center' }}>Brand colour and hiding “Made with xlai” are on the Pro plan.</p>}
      </div>
      <div className="set-foot">
        <span className="set-msg">
          {err && <span className="err" role="alert" style={{ margin: 0 }}>{err}</span>}
          {msg && <span className="ok" role="status">{msg}</span>}
        </span>
        <button className="btn btn-primary">Save changes</button>
      </div>
    </form>
  );
}

export function DeleteCalculator({ id, slug }: { id: string; slug: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  async function del() {
    const r = await call(`/api/calculators/${id}`, 'DELETE', { confirm: typed });
    if (!r.ok) setErr(String(r.j.error ?? 'Could not delete.')); else window.location.href = '/app';
  }
  if (!open) return <button className="btn btn-danger" onClick={() => setOpen(true)}>Delete this tool</button>;
  return (
    <div className="stack notice block">
      <p><strong>This deletes the tool and all its saved records for good.</strong> Type <code>{slug}</code> to confirm.</p>
      <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type the web address to confirm" />
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="btn btn-danger" disabled={typed.trim().toLowerCase() !== slug} onClick={del}>Delete for good</button><button className="btn" onClick={() => setOpen(false)}>Keep it</button></div>
    </div>
  );
}
