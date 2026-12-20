'use client';
import { useEffect, useState } from 'react';

type Constant = { cell: string; label: string; raw: number | boolean; display: string; percent: boolean; usedBy: string[] };
type Impact = Array<{ label: string; before: string; after: string; changed: boolean }>;
type Ov = Record<string, number | boolean>;

const TYPING = /^-?\d*\.?\d*$/;
const decimalsOf = (n: number) => { const m = /\.(\d+)/.exec(String(n)); return m ? m[1].length : 0; };
const round = (n: number) => Math.round(n * 1e8) / 1e8;
const toDraft = (c: Constant, v: number | boolean): string => (typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(c.percent ? round(v * 100) : v));

/** Fixed values behind the results (rates, fees, factors). Excel stays the source: overrides are applied on top and compared before vs after. */
export default function ConstantsPanel({ calculatorId, versionId, onSaved }: { calculatorId: string; versionId: string; onSaved: (ov: Ov, at: string | null) => void }) {
  const [list, setList] = useState<Constant[]>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Ov>({});
  const [at, setAt] = useState<string | null>(null);
  const [impact, setImpact] = useState<Impact>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/calculators/${calculatorId}/constants?version=${versionId}`)
      .then(async (r) => ({ ok: r.ok, j: await r.json() }))
      .then(({ ok, j }) => {
        if (!live) return;
        if (!ok) { setError(j.error ?? 'Could not read the fixed values.'); return; }
        const cs = j.constants as Constant[];
        const ov = j.overrides as Ov;
        setList(cs); setSaved(ov); setAt(j.overridesAt);
        setDrafts(Object.fromEntries(cs.filter((c) => c.cell in ov).map((c) => [c.cell, toDraft(c, ov[c.cell])])));
      })
      .catch(() => live && setError('Could not read the fixed values.'));
    return () => { live = false; };
  }, [calculatorId, versionId]);

  function parse(c: Constant, s: string): number | boolean | null | 'bad' {
    const t = s.trim();
    if (t === '') return null;
    if (typeof c.raw === 'boolean') return t === 'yes';
    const n = Number(t.replace(/,/g, '').replace(/%$/, ''));
    if (!Number.isFinite(n)) return 'bad';
    const v = c.percent ? round(n / 100) : n;
    return v === c.raw ? null : v;
  }

  const next: Ov = {};
  let bad = '';
  for (const c of list ?? []) {
    const v = parse(c, drafts[c.cell] ?? '');
    if (v === 'bad') bad = c.label; else if (v !== null) next[c.cell] = v;
  }
  const dirty = JSON.stringify(next) !== JSON.stringify(saved);

  async function apply() {
    setBusy(true); setError('');
    const r = await fetch(`/api/calculators/${calculatorId}/constants`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionId, overrides: next }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setError(j.error ?? 'Could not apply these values.'); return; }
    setSaved(j.overrides); setAt(j.overridesAt); setImpact(j.impact);
    onSaved(j.overrides, j.overridesAt);
  }

  const count = Object.keys(saved).length;
  return (
    <div className="pane-fill" style={{ minHeight: 0, display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
      <p className="muted" style={{ fontSize: '.85rem', margin: 0 }}>
        Values stored in your file that feed the results, such as a rate or a fee. Type a new value to use it in this tool. Your Excel file is not changed, and the original stays visible so every override can be audited.
      </p>
      {error && <p className="notice block" role="alert">{error}</p>}
      {!list ? <p>Loading…</p> : list.length === 0 ? <p className="muted">No fixed values feed your results. Everything that matters is already a box people fill in.</p> : (
        <div className="table-wrap" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
          <table className="t">
            <thead><tr><th>Value</th><th className="tight">Cell</th><th className="tight">In Excel</th><th style={{ width: '9rem' }}>Use instead</th><th>Affects</th></tr></thead>
            <tbody>
              {list.map((c) => {
                const d = drafts[c.cell] ?? '';
                const on = parse(c, d);
                const changed = on !== null && on !== 'bad';
                return (
                  <tr key={c.cell} className={changed ? 'row-ov' : ''}>
                    <td>{c.label} {saved[c.cell] !== undefined && <span className="badge badge-warn" style={{ fontSize: '.7rem' }}>Overridden</span>}</td>
                    <td className="muted" style={{ fontSize: '.8rem' }}>{c.cell.slice(c.cell.lastIndexOf('!') + 1)}</td>
                    <td className="muted">{c.display}</td>
                    <td>
                      {typeof c.raw === 'boolean' ? (
                        <select className="input" aria-label={`Use instead: ${c.label}`} value={d} onChange={(e) => setDrafts({ ...drafts, [c.cell]: e.target.value })}>
                          <option value="">Keep ({c.display})</option><option value="yes">Yes</option><option value="no">No</option>
                        </select>
                      ) : (
                        <>
                          <div className="ig">
                            <input className="input" inputMode="decimal" role="spinbutton" aria-label={`Use instead: ${c.label}`} aria-invalid={on === 'bad' ? true : undefined} placeholder={c.percent ? String(round(c.raw * 100)) : String(c.raw)} value={d}
                              onChange={(e) => { if (TYPING.test(e.target.value)) setDrafts({ ...drafts, [c.cell]: e.target.value }); }}
                              onKeyDown={(e) => {
                                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                                e.preventDefault();
                                const rawN = Number(c.raw);
                                const base = c.percent ? round(rawN * 100) : rawN;
                                const cur = d.trim() === '' || Number.isNaN(Number(d)) ? base : Number(d);
                                const dec = decimalsOf(base);
                                const step = (dec > 0 ? Math.pow(10, -dec) : 1) * (e.shiftKey ? 10 : 1);
                                const nv = round(cur + (e.key === 'ArrowUp' ? step : -step));
                                setDrafts({ ...drafts, [c.cell]: String(Number(nv.toFixed(Math.max(dec, 0) + 2))) });
                              }}
                              style={{ textAlign: 'right' }} />
                            {c.percent && <span className="ig-addon end">%</span>}
                          </div>
                          {on === 'bad' && <p className="err" role="alert" style={{ margin: '.25rem 0 0', fontSize: '.78rem' }}>Enter a number, like {String(c.percent ? round(c.raw * 100) : c.raw)}.</p>}
                        </>
                      )}
                    </td>
                    <td className="muted" style={{ fontSize: '.8rem' }}>{c.usedBy.join(', ')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {impact && impact.length > 0 && (
        <div className="notice" role="status">
          <p><strong>Effect on your results</strong>, at the values saved in your Excel file:</p>
          <table className="t" style={{ marginTop: '.4rem' }}><tbody>{impact.map((i) => <tr key={i.label}><td>{i.label}</td><td className="muted">{i.before}</td><td>→</td><td><strong>{i.after}</strong>{i.changed ? '' : ' (no change)'}</td></tr>)}</tbody></table>
        </div>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="hint" style={{ margin: 0 }}>
          {bad ? `“${bad}” needs a number.` : count > 0 ? `${count} overridden${at ? ` · updated ${new Date(at).toLocaleString()}` : ''}. Match Check still compares against your original Excel.` : 'Nothing overridden. Results match your Excel file.'}
        </span>
        <div className="row">
          {count > 0 && <button type="button" className="btn" disabled={busy} onClick={() => setDrafts({})}>Reset all</button>}
          <button type="button" className="btn btn-primary" disabled={busy || !dirty || !!bad} onClick={apply}>{busy ? 'Applying…' : 'Apply values'}</button>
        </div>
      </div>
    </div>
  );
}
