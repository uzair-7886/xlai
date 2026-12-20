'use client';
import { useEffect, useRef, useState } from 'react';

type SheetData = {
  sheets: Array<{ name: string; hidden: boolean }>;
  sheet: string;
  rows: number;
  cols: number;
  colNames: string[];
  truncated: boolean;
  cells: Record<string, { v: string; b?: 1; f?: string; k?: 'f' }>;
};

type Role = 'input' | 'output' | 'constant' | 'formula' | 'empty';
type Ref = { cell: string; label: string; role: Role; display: string; formula?: string; isRange?: boolean };
type Trace = { cell: Ref; precedents: Ref[]; dependents: Ref[] };

type Props = {
  calculatorId: string;
  versionId: string;
  inputCells: Set<string>;
  outputCells: Set<string>;
  onMakeInput?: (cell: string) => Promise<string | null>;
  onMakeOutput?: (cell: string) => Promise<string | null>;
  onRemove?: (cell: string) => void;
  onClose: () => void;
  /** Inspect-only mode for admins: no editing buttons, formulas first. */
  readOnly?: boolean;
  /** Quick links to the shown results. */
  jump?: Array<{ label: string; cell: string }>;
  startCell?: string;
};

const ROLE: Record<Role, { label: string; cls: string }> = {
  input: { label: 'Input', cls: 'badge' },
  output: { label: 'Result', cls: 'badge badge-ok' },
  constant: { label: 'Fixed value', cls: 'badge badge-warn' },
  formula: { label: 'Formula', cls: 'badge' },
  empty: { label: 'Empty', cls: 'badge' },
};

const short = (cell: string) => cell.slice(cell.lastIndexOf('!') + 1);
const sheetName = (cell: string) => cell.slice(0, cell.lastIndexOf('!'));

async function fetchTrace(cid: string, vid: string, cell: string): Promise<Trace> {
  const r = await fetch(`/api/calculators/${cid}/trace?version=${vid}&cell=${encodeURIComponent(cell)}`);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? 'Could not read this cell.');
  return j as Trace;
}

/** One row of the "what feeds this" tree. Formula rows expand to show their own inputs, down to the raw numbers. */
function TraceNode({ item, cid, vid, depth, onJump }: { item: Ref; cid: string; vid: string; depth: number; onJump: (cell: string) => void }) {
  const [open, setOpen] = useState(false);
  const [kids, setKids] = useState<Ref[] | null>(null);
  const [err, setErr] = useState('');
  const expandable = item.role === 'formula' && depth < 8;

  async function toggle() {
    if (!expandable) return;
    const next = !open;
    setOpen(next);
    if (next && !kids) {
      try { setKids((await fetchTrace(cid, vid, item.cell)).precedents); } catch (e) { setErr((e as Error).message); }
    }
  }
  const role = ROLE[item.role];
  return (
    <li>
      <div className="tr-row" style={{ paddingLeft: `${depth * 1.1}rem` }}>
        <button type="button" className="tr-caret" onClick={toggle} disabled={!expandable} aria-label={open ? 'Collapse' : 'Expand'} aria-expanded={expandable ? open : undefined}>{expandable ? (open ? '▾' : '▸') : ''}</button>
        <button type="button" className="tr-cell" onClick={() => onJump(item.cell)} title="Show this cell in the sheet">{short(item.cell)}</button>
        <span className="tr-label">{item.label}{item.isRange ? <span className="muted"> (range)</span> : null}</span>
        <span className={role.cls} style={{ fontSize: '.7rem' }}>{role.label}</span>
        <span className="tr-val">{item.display || '–'}</span>
      </div>
      {open && item.formula && <div className="tr-formula" style={{ marginLeft: `${depth * 1.1 + 1.4}rem` }}>{item.formula}</div>}
      {err && <p className="err" style={{ marginLeft: `${depth * 1.1 + 1.4}rem` }}>{err}</p>}
      {open && kids && (
        <ul className="tr-list">
          {kids.map((k) => <TraceNode key={k.cell} item={k} cid={cid} vid={vid} depth={depth + 1} onJump={onJump} />)}
          {kids.length === 0 && <li className="muted" style={{ paddingLeft: `${(depth + 1) * 1.1 + 1.4}rem` }}>Nothing else feeds this cell.</li>}
        </ul>
      )}
    </li>
  );
}

/** The owner's sheet. Click a cell: say what it is, and see its formula and everything that feeds it. */
export default function SheetPicker({ calculatorId, versionId, inputCells, outputCells, onMakeInput, onMakeOutput, onRemove, onClose, readOnly, jump, startCell }: Props) {
  const [name, setName] = useState<string | undefined>(startCell ? sheetName(startCell) : undefined);
  const [data, setData] = useState<SheetData>();
  const [sel, setSel] = useState<string>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [trace, setTrace] = useState<Trace>();
  const pending = useRef<string | undefined>(startCell ? short(startCell) : undefined);

  useEffect(() => {
    let live = true;
    setError('');
    fetch(`/api/calculators/${calculatorId}/sheet?version=${versionId}${name ? `&name=${encodeURIComponent(name)}` : ''}`)
      .then(async (r) => ({ ok: r.ok, j: await r.json() }))
      .then(({ ok, j }) => {
        if (!live) return;
        if (!ok) setError(j.error ?? 'Could not show your sheet.');
        else { setData(j); setSel(pending.current); pending.current = undefined; }
      })
      .catch(() => live && setError('Could not show your sheet.'));
    return () => { live = false; };
  }, [calculatorId, versionId, name]);

  const ref = sel && data ? `${data.sheet}!${sel}` : undefined;
  const cell = sel ? data?.cells[sel] : undefined;
  const isIn = ref ? inputCells.has(ref) : false;
  const isOut = ref ? outputCells.has(ref) : false;

  useEffect(() => {
    setTrace(undefined);
    if (!ref) return;
    let live = true;
    fetchTrace(calculatorId, versionId, ref).then((t) => live && setTrace(t)).catch(() => undefined);
    return () => { live = false; };
  }, [calculatorId, versionId, ref]);

  function go(key: string) {
    const sh = sheetName(key);
    if (data && sh !== data.sheet) { pending.current = short(key); setName(sh); } else setSel(short(key));
  }

  async function act(fn?: (c: string) => Promise<string | null>) {
    if (!ref || !fn) return;
    setBusy(true); setError('');
    const err = await fn(ref);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <div className="stack" role="region" aria-label="Your sheet">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3>{readOnly ? 'Inspect formulas' : 'Your sheet'}</h3>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>
      <p className="muted" style={{ fontSize: '.875rem' }}>
        {readOnly ? 'Read-only. Click any cell to see its formula and trace it back to the inputs.' : 'Click a cell to see its formula, or choose what it is. Green edge = a result. Blue edge = a box to fill in.'}
      </p>
      {jump && jump.length > 0 && (
        <div className="row" style={{ gap: '.4rem' }}>
          <span className="hint" style={{ margin: 0 }}>Trace a result:</span>
          {jump.map((j) => <button key={j.cell} type="button" className="btn" style={{ minHeight: '1.9rem', padding: '.15rem .6rem', fontSize: '.8rem' }} onClick={() => go(j.cell)}>{j.label}</button>)}
        </div>
      )}
      {error && <p className="err" role="alert">{error}</p>}
      {!data ? <p>Loading…</p> : (
        <>
          <div style={{ overflow: 'auto', maxHeight: '34vh', border: '1px solid var(--line)' }}>
            <table className="grid-sheet">
              <thead><tr><th scope="col" aria-label="row" />{data.colNames.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: data.rows }, (_, r) => r + 1).map((r) => (
                  <tr key={r}>
                    <th scope="row">{r}</th>
                    {data.colNames.map((c) => {
                      const addr = `${c}${r}`;
                      const x = data.cells[addr];
                      const full = `${data.sheet}!${addr}`;
                      const cls = [sel === addr ? 'sel' : '', inputCells.has(full) ? 'is-in' : '', outputCells.has(full) ? 'is-out' : '', x?.k ? 'is-fx' : ''].join(' ');
                      return (
                        <td key={c} className={cls} onClick={() => setSel(addr)} style={{ background: x?.f ? `#${x.f}` : undefined, color: x?.f ? '#111' : undefined, fontWeight: x?.b ? 700 : undefined, cursor: 'pointer' }} title={x?.v}>
                          {x?.v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.truncated && <p className="hint">Only the top-left part of this sheet is shown.</p>}
          <div className="row" role="tablist" aria-label="Sheets">
            {data.sheets.map((s) => (
              <button key={s.name} type="button" role="tab" aria-selected={s.name === data.sheet} className="btn" style={{ minHeight: '2rem', background: s.name === data.sheet ? 'var(--soft)' : undefined }} onClick={() => setName(s.name)}>
                {s.name}{s.hidden ? ' (hidden)' : ''}
              </button>
            ))}
          </div>
          {sel && ref ? (
            <div className="card stack" style={{ background: 'var(--soft)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <p><strong>{data.sheet}, cell {sel}</strong>{trace ? <> · {trace.cell.label}</> : null}{cell?.v ? <> · showing “{cell.v}”</> : null}</p>
                {trace && <span className={ROLE[trace.cell.role].cls}>{ROLE[trace.cell.role].label}</span>}
              </div>
              {trace?.cell.formula ? <div className="tr-formula" aria-label="Formula">{trace.cell.formula}</div> : trace ? <p className="muted" style={{ fontSize: '.875rem' }}>{trace.cell.role === 'empty' ? 'This cell is empty.' : 'This is a typed value, not a formula.'}</p> : <p className="hint">Reading this cell…</p>}
              {trace && trace.precedents.length > 0 && (
                <div>
                  <p className="section-label" style={{ marginBottom: '.3rem' }}>What feeds this cell</p>
                  <ul className="tr-list">{trace.precedents.map((p) => <TraceNode key={p.cell} item={p} cid={calculatorId} vid={versionId} depth={0} onJump={go} />)}</ul>
                </div>
              )}
              {trace && trace.dependents.length > 0 && (
                <div>
                  <p className="section-label" style={{ marginBottom: '.3rem' }}>Used by</p>
                  <div className="row" style={{ gap: '.35rem' }}>{trace.dependents.map((d) => <button key={d.cell} type="button" className="btn" style={{ minHeight: '1.8rem', padding: '.1rem .55rem', fontSize: '.8rem' }} onClick={() => go(d.cell)} title={d.formula}>{short(d.cell)} · {d.label}</button>)}</div>
                </div>
              )}
              {!readOnly && (
                <div className="row">
                  {!isIn && !cell?.k && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(onMakeInput)}>Make this a box to fill in</button>}
                  {!isOut && cell?.k === 'f' && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(onMakeOutput)}>Show this as a result</button>}
                  {!isOut && !cell?.k && <button type="button" className="btn" disabled={busy} onClick={() => act(onMakeOutput)}>Show this as a result</button>}
                  {(isIn || isOut) && <button type="button" className="btn btn-danger" onClick={() => ref && onRemove?.(ref)}>Remove</button>}
                </div>
              )}
            </div>
          ) : <p className="muted">Nothing selected yet.</p>}
        </>
      )}
    </div>
  );
}
