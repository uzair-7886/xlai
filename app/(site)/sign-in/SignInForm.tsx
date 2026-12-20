'use client';
import { useState } from 'react';

export default function SignInForm({ google, initialError }: { google: boolean; initialError: string }) {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string>();
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: unknown) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(j.error ?? 'Something went wrong. Please try again.');
        return null;
      }
      return j as { devCode?: string };
    } catch {
      setError('We could not reach the server. Please check your internet and try again.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    const j = await post('/api/auth/start', { email });
    if (j) {
      setDevCode(j.devCode);
      setStep('code');
    }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const j = await post('/api/auth/verify', { email, code });
    if (j) window.location.href = '/app';
  }

  if (step === 'email') {
    return (
      <form onSubmit={sendCode} className="card stack" noValidate>
        <div><h1>Sign in to xlai</h1><p className="muted">No password. We email you a 6-digit code.</p></div>
        {google && (
          <>
            <a className="btn btn-block" href="/api/auth/google" style={{ gap: '.6rem' }}><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.3 6.5v5.4h6.9c4-3.7 6.6-9.2 6.6-15.9z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.9-5.4c-2 1.3-4.5 2.1-7.6 2.1-5.800 0-10.800-3.900-12.500-9.200H4.400v5.600C8 41.500 15.400 46 24 46z"/><path fill="#FBBC05" d="M11.500 28.200c-.4-1.300-.7-2.700-.7-4.200s.3-2.900.7-4.200v-5.600H4.400C2.900 17.200 2 20.500 2 24s.9 6.800 2.400 9.800l7.100-5.600z"/><path fill="#EA4335" d="M24 10.600c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300C34.900 4.100 29.900 2 24 2 15.400 2 8 6.500 4.400 14.200l7.100 5.600c1.700-5.300 6.700-9.200 12.500-9.200z"/></svg>Continue with Google</a>
            <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', fontSize: '.8rem' }}><hr style={{ flex: 1, border: 0, borderTop: '1px solid var(--line)' }} />OR<hr style={{ flex: 1, border: 0, borderTop: '1px solid var(--line)' }} /></div>
          </>
        )}
        <div>
          <label className="label" htmlFor="email">Work email</label>
          <input id="email" className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} placeholder="name@example.com" required />
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy || !email}>{busy ? 'Sending…' : 'Email me a code'}</button>
      </form>
    );
  }
  return (
    <form onSubmit={verify} className="card stack" noValidate>
      <div><h1>Check your email</h1><p className="muted">We sent a 6-digit code to <strong style={{ color: 'var(--fg)' }}>{email}</strong>. It expires in 10 minutes.</p></div>
      {devCode && <p className="notice warn">Local development: no email service is set up, so your code is <strong>{devCode}</strong>.</p>}
      <div>
        <label className="label" htmlFor="code">Verification code</label>
        <input id="code" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={!!error} style={{ fontSize: '1.4rem', letterSpacing: '.35rem', textAlign: 'center', fontWeight: 600 }} />
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy || code.replace(/\s/g, '').length !== 6}>{busy ? 'Checking…' : 'Sign in'}</button>
      <button type="button" className="btn btn-block" onClick={() => { setStep('email'); setCode(''); setError(''); }}>Use a different email</button>
    </form>
  );
}
