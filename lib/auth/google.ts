// Google sign-in through Supabase Auth (OAuth, PKCE), without the Supabase SDK.
// Flow: /api/auth/google -> Supabase /authorize (Google) -> /api/auth/callback?code=... -> token exchange -> our session cookie.
import { createHash, randomBytes } from 'node:crypto';

export const googleConfigured = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export const PKCE_COOKIE = 'xlai_pkce';

const supabaseUrl = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');

export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

/** Where to send the browser to start Google sign-in. redirectTo must be in Supabase's allowed redirect URLs. */
export function googleAuthorizeUrl(redirectTo: string, challenge: string): string {
  const u = new URL(`${supabaseUrl()}/auth/v1/authorize`);
  u.searchParams.set('provider', 'google');
  u.searchParams.set('redirect_to', redirectTo);
  u.searchParams.set('code_challenge', challenge);
  u.searchParams.set('code_challenge_method', 's256');
  return u.toString();
}

export type GoogleUser = { email: string; fullName?: string };

type SupabaseUser = { email?: string; email_confirmed_at?: string | null; user_metadata?: { full_name?: string; name?: string; email_verified?: boolean } };

/** Exchange the one-time code for the signed-in user. Only a verified email is accepted. */
export async function exchangeGoogleCode(code: string, verifier: string, fetchImpl: typeof fetch = fetch): Promise<GoogleUser> {
  const res = await fetchImpl(`${supabaseUrl()}/auth/v1/token?grant_type=pkce`, {
    method: 'POST',
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  });
  if (!res.ok) throw new Error(`Supabase token exchange failed (${res.status})`);
  const body = (await res.json()) as { user?: SupabaseUser };
  const u = body.user;
  const email = u?.email?.trim().toLowerCase();
  if (!email) throw new Error('Google did not return an email address');
  if (!u?.email_confirmed_at && !u?.user_metadata?.email_verified) throw new Error('Google email is not verified');
  return { email, fullName: u.user_metadata?.full_name ?? u.user_metadata?.name };
}
