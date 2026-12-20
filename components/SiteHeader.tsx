import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import SignOutButton from './SignOutButton';
import Logo from './Logo';
import { TourButton } from './Tour';

export default async function SiteHeader() {
  const user = await currentUser();
  const who = user?.fullName || user?.email || '';
  return (
    <header className="topbar no-print">
      <div className="wrap topbar-in">
        <Link href={user ? '/app' : '/'} aria-label="xlai home" style={{ textDecoration: 'none' }}><Logo size={30} /></Link>
        {user ? (
          <>
            <nav className="tabs" aria-label="Main" data-tour="nav">
              <Link href="/app" className="tab"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h4" /></svg>Tools</Link>
              <Link href="/app/billing" className="tab"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></svg>Billing</Link>
              {user.isAdmin && <Link href="/admin" className="tab">Admin</Link>}
            </nav>
            <TourButton />
            <span className="muted" style={{ fontSize: '.875rem', maxWidth: '14rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={who}>{who}</span>
            <SignOutButton />
          </>
        ) : (
          <>
            <nav className="tabs" aria-label="Main"><a href="/#pricing" className="tab">Pricing</a></nav>
            <Link href="/sign-in" className="btn btn-primary">Sign in</Link>
          </>
        )}
      </div>
    </header>
  );
}
