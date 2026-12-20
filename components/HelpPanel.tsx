'use client';
import { useState } from 'react';

type Props = { email?: string; calUrl?: string; whatsappUrl?: string };

export default function HelpPanel({ email, calUrl, whatsappUrl }: Props) {
  const [attach, setAttach] = useState(false);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [err, setErr] = useState('');

  async function send() {
    setState('sending');
    const res = await fetch('/api/support', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: msg, attachLatest: attach }) });
    const j = await res.json().catch(() => ({}));
    if (res.ok) setState('sent');
    else { setErr(j.error ?? 'Could not send.'); setState('error'); }
  }

  return (
    <div className="no-print" style={{ position: 'fixed', right: '1rem', bottom: '1rem', zIndex: 50 }}>
      {open && (
        <div className="card stack" role="dialog" aria-label="Need help?" style={{ width: 'min(22rem, calc(100vw - 2rem))', marginBottom: '.5rem', boxShadow: '0 8px 30px rgba(0,0,0,.25)' }}>
          <h3>We are happy to help</h3>
          <p className="muted">We usually reply within a few hours.</p>
          {calUrl && <a className="btn btn-block" href={calUrl} target="_blank" rel="noreferrer">Book a free 15-minute call</a>}
          {whatsappUrl && <a className="btn btn-block" href={whatsappUrl} target="_blank" rel="noreferrer">Message us on WhatsApp</a>}
          {email && <a className="btn btn-block" href={`mailto:${email}`}>Email {email}</a>}
          {state === 'sent' ? (
            <p className="ok">Thank you. We got your message{attach ? ' and your file' : ''}.</p>
          ) : (
            <div>
              <label className="label" htmlFor="help-msg">Write to us here</label>
              <textarea id="help-msg" className="input" rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="What do you need help with?" />
              <label className="row" style={{ flexWrap: 'nowrap', marginTop: '.5rem' }}><input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} style={{ width: '1.4rem', height: '1.4rem' }} /> Send my latest Excel file too</label>
              {state === 'error' && <p className="err">{err}</p>}
              <button type="button" className="btn btn-primary btn-block" style={{ marginTop: '.5rem' }} disabled={state === 'sending' || (!msg.trim() && !attach)} onClick={send}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
            </div>
          )}
        </div>
      )}
      <button type="button" data-tour="help" className="btn btn-primary" aria-expanded={open} onClick={() => setOpen(!open)} style={{ borderRadius: '999px', boxShadow: '0 4px 14px rgba(0,0,0,.3)' }}>
        {open ? 'Close' : 'Need help?'}
      </button>
    </div>
  );
}
