'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import SheetPicker from './SheetPicker';
import ConstantsPanel from './ConstantsPanel';
import type { CalcConfig, FieldType, InputField, OutputField } from '@/lib/types';

type Props = {
  calculatorId: string;
  versionId: string;
  initial: CalcConfig;
  maybeInputs: InputField[];
  maybeOutputs: OutputField[];
  lowConfidence: boolean;
  match: { total: number; matched: number; answersTotal: number; answersMatched: number; noCached: number };
};

const TYPES: Array<[FieldType, string]> = [['number', 'Number'], ['currency', 'Money'], ['percent', 'Percent'], ['date', 'Date'], ['choice', 'Choose from a list'], ['yesno', 'Yes or No'], ['text', 'Words']];

function mergeFields<T extends { cell: string; enabled: boolean }>(chosen: T[], maybe: T[]): T[] {
  const have = new Set(chosen.map((c) => c.cell));
  return [...chosen, ...maybe.filter((m) => !have.has(m.cell))];
}

export default function Wizard({ calculatorId, versionId, initial, maybeInputs, maybeOutputs, lowConfidence, match }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [inputs, setInputs] = useState<InputField[]>(() => mergeFields(initial.inputs, maybeInputs));
  const [outputs, setOutputs] = useState<OutputField[]>(() => mergeFields(initial.outputs, maybeOutputs));
  const [sections, setSections] = useState(initial.sections);
  const [showSheet, setShowSheet] = useState(lowConfidence);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [counter, setCounter] = useState(1);
  const [view, setView] = useState<'inputs' | 'fixed'>('inputs');
  const [overrides, setOverrides] = useState(initial.overrides);
  const [overridesAt, setOverridesAt] = useState(initial.overridesAt);
  const [jumpTo, setJumpTo] = useState<string>();

  const inputCells = useMemo(() => new Set(inputs.filter((i) => i.enabled).map((i) => i.cell)), [inputs]);
  const outputCells = useMemo(() => new Set(outputs.filter((o) => o.enabled).map((o) => o.cell)), [outputs]);

  const patchIn = (id: string, p: Partial<InputField>) => setInputs((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const patchOut = (id: string, p: Partial<OutputField>) => setOutputs((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = <T,>(xs: T[], i: number, d: -1 | 1): T[] => {
    const j = i + d;
    if (j < 0 || j >= xs.length) return xs;
    const c = [...xs];
    [c[i], c[j]] = [c[j], c[i]];
    return c;
  };
  const setMain = (id: string) => setOutputs((xs) => xs.map((x) => ({ ...x, main: x.id === id, enabled: x.id === id ? true : x.enabled })));

  async function addField(cell: string, kind: 'input' | 'output'): Promise<string | null> {
    const existing = (kind === 'input' ? inputs : outputs).find((f) => f.cell === cell);
    if (existing) {
      if (kind === 'input') patchIn(existing.id, { enabled: true }); else patchOut(existing.id, { enabled: true });
      return null;
    }
    const id = `${kind === 'input' ? 'in' : 'out'}_x${counter}`;
    setCounter((c) => c + 1);
    const res = await fetch(`/api/calculators/${calculatorId}/field`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionId, cell, kind, fieldId: id }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return j.error ?? 'Could not use that cell.';
    if (kind === 'input') {
      const sheet = cell.slice(0, cell.lastIndexOf('!'));
      let sec = sections.find((s) => s.sheet === sheet);
      if (!sec) { sec = { id: `s${sections.length + 1}`, title: sheet, sheet }; setSections((s) => [...s, sec!]); }
      setInputs((xs) => [...xs, { ...j.field, section: sec!.id }]);
    } else {
      setOutputs((xs) => [...xs, { ...j.field, main: xs.every((o) => !o.enabled || !o.main) && xs.filter((o) => o.enabled).length === 0 }]);
    }
    return null;
  }
  function removeCell(cell: string) {
    setInputs((xs) => xs.map((x) => (x.cell === cell ? { ...x, enabled: false } : x)));
    setOutputs((xs) => xs.map((x) => (x.cell === cell ? { ...x, enabled: false, main: false } : x)));
  }

  const enabledIn = inputs.filter((i) => i.enabled);
  const enabledOut = outputs.filter((o) => o.enabled);

  async function save() {
    setError('');
    const outs = outputs.map((o) => ({ ...o }));
    if (!outs.some((o) => o.enabled && o.main)) {
      const first = outs.find((o) => o.enabled);
      if (first) first.main = true;
    }
    if (!enabledIn.length) { setError('Pick at least one box for people to fill in.'); return; }
    if (!enabledOut.length) { setError('Pick at least one result to show.'); return; }
    setSaving(true);
    const cfg: CalcConfig = { title, description, sections, inputs, outputs: outs, overrides: overrides && Object.keys(overrides).length ? overrides : undefined, overridesAt };
    const res = await fetch(`/api/calculators/${calculatorId}/config`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionId, config: cfg }) });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { setError(j.error ?? 'Could not save your changes.'); return; }
    router.push(`/app/c/${calculatorId}?saved=1`);
    router.refresh();
  }

  const allMatch = match.total > 0 && match.matched === match.total;
  const picker = showSheet && (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label="Your sheet">
      <div className="modal">
        <SheetPicker startCell={jumpTo} jump={enabledOut.map((o) => ({ label: o.label, cell: o.cell }))} calculatorId={calculatorId} versionId={versionId} inputCells={inputCells} outputCells={outputCells} onMakeInput={(c) => addField(c, 'input')} onMakeOutput={(c) => addField(c, 'output')} onRemove={removeCell} onClose={() => { setShowSheet(false); setJumpTo(undefined); }} />
      </div>
    </div>
  );

  return (
    <div className="screen dense">
      <div className="page-head">
        <h1>Set up your tool</h1>
        <div className="row">
          <span data-tour="setup-match" className={allMatch ? 'badge badge-ok' : 'badge badge-warn'} title={`${match.matched} of ${match.total} results match your Excel; ${match.answersMatched} of ${match.answersTotal} shown results verified`}>
            {match.total === 0 ? 'Not compared' : allMatch ? `Matches Excel · ${match.matched}/${match.total}` : `${match.total - match.matched} differ from Excel`}
          </span>
          <button type="button" data-tour="setup-sheet" className="btn" onClick={() => setShowSheet(true)}>Show my sheet</button>
          <button type="button" data-tour="setup-save" className="btn btn-primary" disabled={saving || !title.trim()} onClick={save}>{saving ? 'Saving…' : 'Save and preview'}</button>
        </div>
      </div>
      {(error || lowConfidence || match.noCached > 0) && (
        <div className={`notice ${error ? 'block' : 'warn'}`} role={error ? 'alert' : 'status'}>
          {error || (lowConfidence ? 'We were not sure about this file, so please check the lists carefully. We can set it up for you: use “Need help?”.' : `${match.noCached} formulas were never calculated in Excel. Open the file in Excel, press Save, and upload again for a full check.`)}
        </div>
      )}

      <div className="card form-grid" data-tour="setup-name" style={{ gridTemplateColumns: 'minmax(12rem, 1fr) minmax(12rem, 2fr)' }}>
        <div><label className="label" htmlFor="t">Name</label><input id="t" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div><label className="label" htmlFor="d">Description</label><input id="d" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional. Shown under the name." /></div>
      </div>

      <div className="cols cols-setup">
        <section className="pane pane-fill" aria-label="Inputs" data-tour="setup-inputs">
          <div className="card-title">
            <div className="seg" role="tablist" aria-label="Inputs or fixed values">
              <button type="button" role="tab" aria-selected={view === 'inputs'} className={view === 'inputs' ? 'on' : ''} onClick={() => setView('inputs')}>Inputs <span className="muted">({enabledIn.length})</span></button>
              <button type="button" role="tab" aria-selected={view === 'fixed'} data-tour="setup-fixed" className={view === 'fixed' ? 'on' : ''} onClick={() => setView('fixed')}>Fixed values{overrides && Object.keys(overrides).length ? <span className="badge badge-warn" style={{ marginLeft: '.35rem', fontSize: '.7rem' }}>{Object.keys(overrides).length} overridden</span> : null}</button>
            </div>
          </div>
          {view === 'fixed' ? <ConstantsPanel calculatorId={calculatorId} versionId={versionId} onSaved={(ov, at) => { setOverrides(ov); setOverridesAt(at ?? undefined); }} /> : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th className="tight">Show</th><th>Label</th><th>Type</th><th>Unit</th><th className="tight">Req.</th><th className="tight">Cell</th><th className="tight" /></tr></thead>
              <tbody>
                {inputs.map((f, i) => (
                  <tr key={f.id} className={f.enabled ? '' : 'row-off'}>
                    <td><input type="checkbox" className="check" checked={f.enabled} aria-label={`Show ${f.label}`} onChange={(e) => patchIn(f.id, { enabled: e.target.checked })} style={{ width: '1.05rem', height: '1.05rem', accentColor: 'var(--brand)' }} /></td>
                    <td><input className="input" aria-label="Label" value={f.label} aria-invalid={f.needsReview ? true : undefined} onChange={(e) => patchIn(f.id, { label: e.target.value })} /></td>
                    <td>
                      <select className="input" aria-label="Type" value={f.type} onChange={(e) => patchIn(f.id, { type: e.target.value as FieldType })}>
                        {TYPES.filter(([k]) => (k !== 'choice' && k !== 'yesno') || f.options?.length || k === f.type || (k === 'yesno' && f.valueType === 'boolean')).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </td>
                    <td style={{ width: '6rem' }}><input className="input" aria-label="Unit" value={f.unit ?? ''} onChange={(e) => patchIn(f.id, { unit: e.target.value || undefined })} placeholder="e.g. years" /></td>
                    <td><input type="checkbox" checked={f.required} aria-label={`${f.label} is required`} onChange={(e) => patchIn(f.id, { required: e.target.checked })} style={{ width: '1.05rem', height: '1.05rem', accentColor: 'var(--brand)' }} /></td>
                    <td className="muted" style={{ fontSize: '.8rem' }} title={`Example: ${f.default === null || f.default === '' ? 'empty' : String(f.default)}`}>{f.cell.slice(f.cell.lastIndexOf('!') + 1)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="iconbtn" aria-label={`Move ${f.label} up`} disabled={i === 0} onClick={() => setInputs((xs) => move(xs, i, -1))}>↑</button>{' '}
                      <button type="button" className="iconbtn" aria-label={`Move ${f.label} down`} disabled={i === inputs.length - 1} onClick={() => setInputs((xs) => move(xs, i, 1))}>↓</button>
                    </td>
                  </tr>
                ))}
                {inputs.length === 0 && <tr><td colSpan={7} className="muted">No inputs found. Use “Show my sheet” to pick them.</td></tr>}
              </tbody>
            </table>
          </div>)}
        </section>

        <section className="pane pane-fill" aria-label="Results" data-tour="setup-outputs">
          <div className="card-title"><h2>Results <span className="muted" style={{ fontWeight: 500 }}>({enabledOut.length} shown)</span></h2></div>
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th className="tight">Show</th><th>Label</th><th className="tight">Main</th><th className="tight" /><th className="tight" /></tr></thead>
              <tbody>
                {outputs.map((f, i) => (
                  <tr key={f.id} className={f.enabled ? '' : 'row-off'}>
                    <td><input type="checkbox" checked={f.enabled} aria-label={`Show ${f.label}`} onChange={(e) => patchOut(f.id, { enabled: e.target.checked, main: e.target.checked ? f.main : false })} style={{ width: '1.05rem', height: '1.05rem', accentColor: 'var(--brand)' }} /></td>
                    <td><input className="input" aria-label="Label" value={f.label} aria-invalid={f.needsReview ? true : undefined} onChange={(e) => patchOut(f.id, { label: e.target.value })} /></td>
                    <td><input type="radio" name="main" aria-label={`${f.label} is the main result`} checked={!!f.main} disabled={!f.enabled} onChange={() => setMain(f.id)} style={{ width: '1.05rem', height: '1.05rem', accentColor: 'var(--brand)' }} /></td>
                    <td><button type="button" className="iconbtn fx" title="Show the formula behind this result" aria-label={`Show the formula for ${f.label}`} onClick={() => { setJumpTo(f.cell); setShowSheet(true); }}>ƒx</button></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="iconbtn" aria-label={`Move ${f.label} up`} disabled={i === 0} onClick={() => setOutputs((xs) => move(xs, i, -1))}>↑</button>{' '}
                      <button type="button" className="iconbtn" aria-label={`Move ${f.label} down`} disabled={i === outputs.length - 1} onClick={() => setOutputs((xs) => move(xs, i, 1))}>↓</button>
                    </td>
                  </tr>
                ))}
                {outputs.length === 0 && <tr><td colSpan={5} className="muted">No results found. Use “Show my sheet” to pick them.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {picker}
    </div>
  );
}
