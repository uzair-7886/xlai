'use client';
export default function SignOutButton() {
  return (
    <button type="button" className="btn" style={{ minHeight: '2.2rem', padding: '.2rem .75rem' }} onClick={async () => { await fetch('/api/auth/sign-out', { method: 'POST' }); window.location.href = '/'; }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
      Sign out
    </button>
  );
}
