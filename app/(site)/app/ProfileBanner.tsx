'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ProfileBanner() {
  const router = useRouter();
  const [fullName, setName] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [tz, setTz] = useState('UTC');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    try {
      setTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
      /* keep UTC */
    }
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await fetch('/api/account', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName, country, phone, timezone: tz }) });
    router.refresh();
  }
  return (
    <form onSubmit={save} className="card stack">
      <h2>Welcome. Tell us a little about you</h2>
      <div><label className="label" htmlFor="pn">Your name</label><input id="pn" className="input" value={fullName} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></div>
      <div><label className="label" htmlFor="pc">Your country</label><input id="pc" className="input" value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country-name" /></div>
      <div>
        <label className="label" htmlFor="pp">Phone (optional)</label>
        <input id="pp" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" />
        <p className="hint">So we can help you set up. Your time zone ({tz}) was found automatically.</p>
      </div>
      <button className="btn btn-primary" disabled={busy || !fullName.trim()}>Save</button>
    </form>
  );
}
