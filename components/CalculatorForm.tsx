'use client';
import { useMemo, useState } from 'react';
import type { PublicConfig, PublicField } from '@/lib/public';
import Logo from './Logo';

type Output = { id: string; label: string; display: string; main: boolean; unavailable: boolean };
type Props = {
  slug: string;
  title: string;
  description: string;
  config: PublicConfig;
  saveMode: 'off' | 'optional' | 'required';
  preview?: { trialRemaining: number | null; plansUrl: string };
  color?: string;
  hideBadge?: boolean;
  contactEmail?: string;
};

export default function CalculatorForm({ slug, title, description, config, saveMode, preview, color, hideBadge, contactEmail }: Props) {
  const initial = useMemo(() => Object.fromEntries(config.fields.map((f) => [f.id, f.initial])), [config]);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [needPlan, setNeedPlan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outputs, setOutputs] = useState<Output[] | null>(null);
  const [printedAt, setPrintedAt] = useState('');
  const [saveToken, setSaveToken] = useState<string>();
  const [ref, setRef] = useState<number>();
  const [contact, setContact] = useState({ name: '', phone: '', email: '', note: '' });
  const [saveErr, setSaveErr] = useState('');
  const [trialLeft, setTrialLeft] = useState(preview?.trialRemaining ?? null);

  const brand = color ?? undefined;
  const set = (id: string, v: string) => setValues((p) => ({ ...p, [id]: v }));

  function blur(f: PublicField) {
    const msg = checkField(f, values[f.id] ?? '');
    setErrors((p) => { const n = { ...p }; if (msg) n[f.id] = msg; else delete n[f.id]; return n; });
  }

  async function calculate(e: React.FormEvent) {
    e.preventDefault();
    const bad: Record<string, string> = {};
    for (const f of config.fields) { const m = checkField(f, values[f.id] ?? ''); if (m) bad[f.id] = m; }
    if (Object.keys(bad).length) {
      setErrors(bad); setFormError('Please fix the boxes marked in red.');
      const first = config.fields.find((f) => bad[f.id]);
      if (first) document.getElementById(`f-${first.id}`)?.focus();
      return;
    }
    setBusy(true); setErrors({}); setFormError(''); setNeedPlan(false); setSaveErr('');
    try {
      const body: Record<string, unknown> = { inputs: values };
      if (saveMode === 'required') body.save = contact;
      const res = await fetch(`/api/c/${slug}/calculate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 402) setNeedPlan(true);
        setFormError(j.error ?? 'We could not calculate. Please try again.');
        if (j.fields) setErrors(j.fields);
        return;
      }
      setOutputs(j.outputs);
      setSaveToken(j.saveToken);
      setRef(j.referenceNo);
      setPrintedAt(new Date().toLocaleString());
      if (trialLeft !== null) setTrialLeft(Math.max(0, trialLeft - 1));
      setTimeout(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch {
      setFormError('We could not reach the server. Please check your internet and try again.');
    } finally { setBusy(false); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaveErr('');
    const res = await fetch(`/api/c/${slug}/save`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: saveToken, ...contact }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setSaveErr(j.error ?? 'Could not save.'); return; }
    setRef(j.referenceNo); setSaveToken(undefined);
  }

  function reset() { setValues(initial); setOutputs(null); setErrors({}); setFormError(''); setSaveToken(undefined); setRef(undefined); window.scrollTo({ top: 0, behavior: 'smooth' }); }

  const main = outputs?.find((o) => o.main) ?? outputs?.[0];
  const rest = outputs?.filter((o) => o !== main) ?? [];
  const sections = config.sections.length ? config.sections : [{ id: '', title: '' }];

  return (
    <div className="wrap stack calc-wrap" style={{ ['--brand' as string]: brand }}>
      {preview && (
        <div className="notice warn no-print" role="status">
          <strong>Preview, only you can see this.</strong>{' '}
          {trialLeft !== null ? `You have ${trialLeft} free test calculation${trialLeft === 1 ? '' : 's'} left.` : 'Your plan is active.'}
        </div>
      )}
      <header className="no-print">
        <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </header>

      <div className="calc-grid">
      <form onSubmit={calculate} className="stack no-print card" noValidate>
        {sections.map((s) => (
          <fieldset key={s.id} className="calc-section">
            {s.title && config.sections.length > 1 && <legend className="calc-legend">{s.title}</legend>}
            <div className="calc-fields">
              {config.fields.filter((f) => f.section === s.id || !config.sections.length).map((f) => (
                <Field key={f.id} f={f} value={values[f.id] ?? ''} error={errors[f.id]} onChange={(v) => set(f.id, v)} onBlur={() => blur(f)} />
              ))}
            </div>
          </fieldset>
        ))}

        {saveMode === 'required' && (
          <fieldset className="calc-section">
            <legend className="calc-legend">Your details</legend>
            <div className="calc-fields"><ContactFields contact={contact} setContact={setContact} errors={errors} /></div>
          </fieldset>
        )}

        {formError && (
          <div className="notice block" role="alert">
            <p className="err">{formError}</p>
            {needPlan && preview && <p><a className="btn btn-primary" href={preview.plansUrl}>Choose a plan</a></p>}
          </div>
        )}
        <div className="row calc-actions">
          <button className="btn btn-primary" style={{ flex: '1 1 12rem', fontSize: '1.2rem', minHeight: '3rem' }} disabled={busy}>{busy ? 'Calculating…' : 'Calculate'}</button>
          <button type="button" className="btn" onClick={reset}>Start again</button>
        </div>
      </form>

      <aside className="calc-result no-print-hide">
      {!outputs && (
        <div className="card calc-empty" aria-live="polite">
          <h2>Your result</h2>
          <p className="muted">Fill in the boxes, then press <strong>Calculate</strong>. Your result appears here.</p>
        </div>
      )}
      {outputs && main && (
        <section id="results" className="card stack" aria-live="polite" tabIndex={-1}>
          <h2>Your result</h2>
          <div>
            <p className="muted">{main.label}</p>
            <p className="big-answer" style={{ color: main.unavailable ? 'var(--warn)' : undefined }}>{main.display}</p>
          </div>
          {rest.length > 0 && (
            <table className="t">
              <tbody>{rest.map((o) => <tr key={o.id}><th scope="row" style={{ fontWeight: 500 }}>{o.label}</th><td style={{ textAlign: 'right', fontWeight: 650 }}>{o.display}</td></tr>)}</tbody>
            </table>
          )}

          <div className="print-only" style={{ display: 'none' }} />
          <div className="row no-print">
            <button type="button" className="btn" onClick={() => window.print()}>Print this result</button>
          </div>

          {ref !== undefined && <p className="ok" role="status">Saved. Your reference is #{ref}.</p>}
          {saveToken && saveMode !== 'off' && ref === undefined && (
            <form onSubmit={save} className="stack no-print" style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
              <h3>Save this result</h3>
              <p className="muted">So you can find it again later.</p>
              <ContactFields contact={contact} setContact={setContact} errors={{}} />
              {saveErr && <p className="err" role="alert">{saveErr}</p>}
              <button className="btn btn-primary">Save this result</button>
            </form>
          )}
        </section>
      )}
      </aside>
      </div>

      {/* Print layout: date, inputs, answers, reference, branding. */}
      {outputs && (
        <section className="print-sheet" style={{ display: 'none' }} aria-hidden>
          <div className="ps-head">
            <div>
              <h1 className="ps-title">{title}</h1>
              <p className="ps-meta">{printedAt}{ref !== undefined ? ` · Reference #${ref}` : ''}</p>
            </div>
            {!hideBadge && <Logo size={44} />}
          </div>
          <h3 className="ps-h">Your details</h3>
          <table className="t"><tbody>
            {config.fields.map((f) => <tr key={f.id}><th scope="row">{f.label}</th><td>{values[f.id]}{f.unit ? ` ${f.unit}` : f.type === 'percent' ? '%' : ''}</td></tr>)}
          </tbody></table>
          <h3 className="ps-h">Your result</h3>
          <div className="ps-answer">
            <span>{main?.label}</span>
            <strong>{main?.display}</strong>
          </div>
          {rest.length > 0 && (
            <table className="t"><tbody>
              {rest.map((o) => <tr key={o.id}><th scope="row">{o.label}</th><td><strong>{o.display}</strong></td></tr>)}
            </tbody></table>
          )}
          <p className="ps-foot">{contactEmail ? `Questions? ${contactEmail}` : ''}{!hideBadge ? `${contactEmail ? ' · ' : ''}Made with xlai` : ''}</p>
        </section>
      )}
      <style>{`@media print { .print-sheet { display: block !important; } }`}</style>

      <footer className="muted no-print" style={{ fontSize: '.9rem' }}>
        {contactEmail && <p>Questions? <a href={`mailto:${contactEmail}`}>{contactEmail}</a></p>}
        {!hideBadge && <p className="row" style={{ gap: '.5rem' }}>Made with <a href="/" aria-label="xlai" style={{ textDecoration: 'none' }}><Logo size={24} /></a></p>}
      </footer>
    </div>
  );
}

function ContactFields({ contact, setContact, errors }: { contact: { name: string; phone: string; email: string; note: string }; setContact: (c: { name: string; phone: string; email: string; note: string }) => void; errors: Record<string, string> }) {
  const up = (k: keyof typeof contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setContact({ ...contact, [k]: e.target.value });
  return (
    <>
      <div><label className="label" htmlFor="c-name">Your name</label><input id="c-name" className="input" value={contact.name} onChange={up('name')} autoComplete="name" aria-invalid={!!errors.name} />{errors.name && <p className="err">Please add your name.</p>}</div>
      <div><label className="label" htmlFor="c-phone">Phone</label><input id="c-phone" className="input" value={contact.phone} onChange={up('phone')} autoComplete="tel" inputMode="tel" aria-invalid={!!errors.contact} /></div>
      <div><label className="label" htmlFor="c-email">Email</label><input id="c-email" className="input" type="email" value={contact.email} onChange={up('email')} autoComplete="email" aria-invalid={!!errors.contact} />{errors.contact && <p className="err">Please add a phone or an email.</p>}</div>
      <div><label className="label" htmlFor="c-note">Note (optional)</label><textarea id="c-note" className="input" rows={2} value={contact.note} onChange={up('note')} /></div>
    </>
  );
}

const isNum = (f: PublicField) => f.type === 'number' || f.type === 'currency' || f.type === 'percent';
const parseNum = (s: string) => {
  const t = s.replace(/[,\s$€£]/g, '').replace(/%$/, '');
  return t === '' || t === '-' || t === '+' ? NaN : Number(t);
};
// Characters a number box accepts while typing: digits, one decimal point, a sign, thousands commas, a currency symbol, a trailing %.
const NUM_TYPING = /^[\s$€£+-]*[\d,]*\.?\d*\s*%?$/;
const fmt = (n: number) => String(Number(n.toPrecision(12)));

function checkField(f: PublicField, value: string): string {
  const v = value.trim();
  if (v === '') return f.required ? 'Please fill this in.' : '';
  if (isNum(f)) {
    const n = parseNum(v);
    if (!Number.isFinite(n)) return 'Please enter a number, like 12 or 3.5.';
    if (f.min !== undefined && n < f.min) return `Please use ${f.min} or more.`;
    if (f.max !== undefined && n > f.max) return `Please use ${f.max} or less.`;
  }
  return '';
}

function Field({ f, value, error, onChange, onBlur }: { f: PublicField; value: string; error?: string; onChange: (v: string) => void; onBlur: () => void }) {
  const id = `f-${f.id}`;
  const describedBy = [f.help ? `${id}-hint` : '',error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  const common = { id, 'aria-invalid': !!error, 'aria-describedby': describedBy, className: 'input' } as const;
  const ph = f.example && (f.type === 'number' || f.type === 'currency' || f.type === 'percent') ? f.example : undefined;
  let control: React.ReactNode;
  if (f.type === 'choice' || f.type === 'yesno') {
    control = (
      <select {...common} value={value} onChange={(e) => onChange(e.target.value)}>
        {!value && <option value="">Choose…</option>}
        {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (f.type === 'date') {
    control = <input {...common} type="date" value={value} onChange={(e) => onChange(e.target.value)} />;
  } else if (f.type === 'text') {
    control = <input {...common} type="text" value={value} onChange={(e) => onChange(e.target.value)} />;
  } else {
    const step = f.decimals && f.decimals > 0 ? Math.pow(10, -f.decimals) : 1;
    const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const cur = parseNum(value);
      const base = Number.isFinite(cur) ? cur : (f.min ?? 0);
      const delta = step * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      let next = Number.isFinite(cur) ? base + delta : base;
      if (f.min !== undefined) next = Math.max(f.min, next);
      if (f.max !== undefined) next = Math.min(f.max, next);
      onChange(fmt(next));
    };
    const unit = f.unit ?? (f.type === 'percent' ? '%' : undefined);
    control = (
      <div className="ig" data-invalid={!!error}>
      <input
        {...common} className="input input-num" type="text" inputMode="decimal" autoComplete="off" placeholder={ph} value={value}
        role="spinbutton" aria-valuenow={Number.isFinite(parseNum(value)) ? parseNum(value) : undefined} aria-valuemin={f.min} aria-valuemax={f.max}
        onKeyDown={onKey} onBlur={onBlur}
        onChange={(e) => { const v = e.target.value; if (NUM_TYPING.test(v)) onChange(v); }}
      />
      {unit && <span className="ig-addon end" aria-hidden>{unit}</span>}
      </div>
    );
  }
  const suffix = isNum(f) ? undefined : f.unit;
  return (
    <div>
      <label className="label" htmlFor={id}>{f.label}</label>
      <div className="row" style={{ flexWrap: 'nowrap', gap: '.5rem' }}>
        <div style={{ flex: 1 }}>{control}</div>
        {suffix && <span className="muted" aria-hidden>{suffix}</span>}
      </div>
      {f.help && <p id={`${id}-hint`} className="hint">{f.help}</p>}
      {error && <p id={`${id}-err`} className="err" role="alert">{error}</p>}
    </div>
  );
}
