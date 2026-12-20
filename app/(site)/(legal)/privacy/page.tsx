export const metadata = { title: 'Privacy policy' };

export default function Privacy() {
  return (
    <div className="wrap stack" style={{ paddingTop: '2rem', paddingBottom: '4rem', maxWidth: '44rem' }}>
      <p className="notice warn">DRAFT. Have a lawyer review this before launch (UK GDPR / GDPR / CCPA). Replace the bracketed parts.</p>
      <h1>Privacy policy</h1>
      <h2>Who is responsible</h2>
      <p>For your own account data, [legal name] is the controller. For the data your visitors enter into your calculators, you are the controller and we are your processor. A data processing agreement is available on request.</p>
      <h2>What we collect</h2>
      <ul style={{ listStyle: 'disc', paddingLeft: '1.4rem' }}>
        <li>Account details: email, name, country, time zone, phone (optional).</li>
        <li>Your uploaded Excel files and the calculators made from them.</li>
        <li>Calculations made on your calculators, and contact details visitors choose to save.</li>
        <li>Basic technical data (IP address, browser) for security and rate limiting.</li>
      </ul>
      <h2>What we do not do</h2>
      <p>We do not sell your data. We do not send your files or your visitors&apos; data to third-party AI services.</p>
      <h2>Who helps us run xlai (subprocessors)</h2>
      <ul style={{ listStyle: 'disc', paddingLeft: '1.4rem' }}>
        <li>Supabase: database, sign-in and file storage (United States).</li>
        <li>Vercel: hosting (United States).</li>
        <li>Paddle: payments, tax and invoicing, as merchant of record.</li>
        <li>Resend: sign-in and notification emails.</li>
        <li>PostHog and Sentry: product analytics and error reports, if enabled.</li>
      </ul>
      <h2>Your rights</h2>
      <p>You can export your records, and ask us to delete your account and data (we delete within 7 days). Contact [support email].</p>
      <h2>Retention</h2>
      <p>If a plan ends, we keep your calculators&apos; records for 90 days so you can export them.</p>
    </div>
  );
}
