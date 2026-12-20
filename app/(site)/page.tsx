import Link from 'next/link';
import { PLANS } from '@/lib/plans';
import Logo from '@/components/Logo';
import { ExcelToPhone, IconBook, IconCheck, IconLock, IconPhone, IconShare, IconTick, IconUpload } from '@/components/LandingVisuals';

const steps = [
  { icon: <IconUpload />, title: 'Upload', text: 'Your Excel file' },
  { icon: <IconCheck />, title: 'Check', text: 'We match it to Excel' },
  { icon: <IconShare />, title: 'Share', text: 'Link, QR or WhatsApp' },
];
const perks = [
  { icon: <IconTick />, title: 'Same results as Excel', text: 'Checked and shown to you' },
  { icon: <IconPhone />, title: 'Easy on any phone', text: 'Big text, one button' },
  { icon: <IconBook />, title: 'Every result saved', text: 'Search and print later' },
  { icon: <IconLock />, title: 'Formulas stay private', text: 'Visitors see results only' },
];

export default function Home() {
  const plans = [PLANS.starter, PLANS.pro];
  const mail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? 'hello@getxlai.com';
  const cal = process.env.NEXT_PUBLIC_CAL_URL;
  return (
    <div className="wrap" style={{ paddingBottom: '5rem' }}>
      <section className="hero">
        <div className="stack" style={{ flex: '1 1 20rem' }}>
          <h1 className="hero-title">
            <span style={{ display: 'block' }}>Excel in.</span>
            <span style={{ display: 'block', color: 'var(--brand)' }}>Calculator out.</span>
          </h1>
          <p className="hero-sub">A live <strong>web calculator</strong> in minutes. <span style={{ whiteSpace: 'nowrap' }}>No building.</span></p>
          <div className="row">
            <Link href="/sign-in" className="btn btn-primary" style={{ fontSize: '1.2rem', minHeight: '3.5rem' }}>Upload my Excel</Link>
          </div>
          <p className="muted">Free to try. Pay only to go live.</p>
        </div>
        <div style={{ flex: '1 1 22rem' }}><ExcelToPhone /></div>
      </section>

      <section aria-labelledby="how" className="stack" style={{ marginTop: '2.5rem' }}>
        <h2 id="how" style={{ textAlign: 'center' }}>How it works</h2>
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={s.title} className="step card">
              <span className="step-num" aria-hidden>{i + 1}</span>
              <span className="step-icon">{s.icon}</span>
              <strong style={{ fontSize: '1.3rem' }}>{s.title}</strong>
              <span className="muted">{s.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Why xlai" className="perks" style={{ marginTop: '2.5rem' }}>
        {perks.map((p) => (
          <div key={p.title} className="perk card">
            <span style={{ color: 'var(--brand)' }}>{p.icon}</span>
            <strong>{p.title}</strong>
            <span className="muted">{p.text}</span>
          </div>
        ))}
      </section>

      <section id="pricing" className="stack" style={{ marginTop: '2.5rem' }}>
        <h2 style={{ textAlign: 'center' }}>Pricing</h2>
        <div className="plans">
          {plans.map((p) => (
            <div key={p.id} className="card plan">
              <h3>{p.name}</h3>
              <p><span style={{ fontSize: '2.6rem', fontWeight: 800 }}>${p.monthly}</span><span className="muted"> /month</span></p>
              <ul className="plan-list">
                <li>{p.calculators} live calculator{p.calculators === 1 ? '' : 's'}</li>
                <li>{p.runsPerMonth.toLocaleString()} calculations a month</li>
                {p.csv && <li>CSV export and your colours</li>}
              </ul>
            </div>
          ))}
          <div className="card plan">
            <h3>Enterprise</h3>
            <p><span style={{ fontSize: '2.6rem', fontWeight: 800 }}>Let&apos;s talk</span></p>
            <ul className="plan-list">
              <li>As many calculators as you need</li>
              <li>Higher calculation limits</li>
              <li>Help setting it all up</li>
            </ul>
            <div className="row" style={{ marginTop: 'auto', paddingTop: '1rem' }}>
              <a className="btn" href={`mailto:${mail}?subject=${encodeURIComponent('xlai Enterprise')}`}>Contact us</a>
              {cal && <a className="btn" href={cal} target="_blank" rel="noreferrer">Book a call</a>}
            </div>
          </div>
        </div>
        <p className="muted" style={{ textAlign: 'center' }}>14-day money-back guarantee on Starter and Pro</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link href="/sign-in" className="btn btn-primary" style={{ fontSize: '1.2rem', minHeight: '3.5rem' }}>Upload my Excel</Link>
        </div>
      </section>

      <footer className="muted row" style={{ justifyContent: 'space-between', marginTop: '3rem' }}>
        <span className="row" style={{ gap: '.75rem' }}><Logo size={28} /><span>© {new Date().getFullYear()}</span></span>
        <span className="row"><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/refund">Refunds</Link></span>
      </footer>
    </div>
  );
}
