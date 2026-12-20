import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import SignInForm from './SignInForm';
import { googleConfigured } from '@/lib/auth/google';
import Logo from '@/components/Logo';

export const metadata = { title: 'Sign in' };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (await currentUser()) redirect('/app');
  return (
    <div className="wrap" style={{ maxWidth: '26rem', paddingTop: 'max(3rem, 12dvh)' }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}><Logo size={52} /></div>
      <SignInForm google={googleConfigured()} initialError={error === 'google_failed' ? 'Google sign-in did not work. Please try again, or use an email code.' : error === 'google_off' ? 'Google sign-in is not turned on yet. Please use an email code.' : ''} />
    </div>
  );
}
