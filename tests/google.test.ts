import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { exchangeGoogleCode, googleAuthorizeUrl, pkcePair } from '@/lib/auth/google';

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co/';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
});

const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('Google sign-in via Supabase', () => {
  it('PKCE challenge is the SHA-256 of the verifier', () => {
    const { verifier, challenge } = pkcePair();
    expect(challenge).toBe(createHash('sha256').update(verifier).digest('base64url'));
    expect(verifier.length).toBeGreaterThanOrEqual(43);
  });
  it('builds the authorize URL', () => {
    const u = new URL(googleAuthorizeUrl('http://localhost:3000/api/auth/callback', 'abc'));
    expect(u.origin + u.pathname).toBe('https://proj.supabase.co/auth/v1/authorize');
    expect(u.searchParams.get('provider')).toBe('google');
    expect(u.searchParams.get('redirect_to')).toBe('http://localhost:3000/api/auth/callback');
    expect(u.searchParams.get('code_challenge_method')).toBe('s256');
  });
  it('returns a lower-cased verified email and name', async () => {
    const u = await exchangeGoogleCode('c', 'v', reply({ user: { email: 'Pat@Example.com', email_confirmed_at: '2026-01-01', user_metadata: { full_name: 'Pat Q' } } }));
    expect(u).toEqual({ email: 'pat@example.com', fullName: 'Pat Q' });
  });
  it('rejects an unverified email, a missing email, and a failed exchange', async () => {
    await expect(exchangeGoogleCode('c', 'v', reply({ user: { email: 'a@b.co' } }))).rejects.toThrow(/verified/);
    await expect(exchangeGoogleCode('c', 'v', reply({ user: { email_confirmed_at: 'x' } }))).rejects.toThrow(/email/);
    await expect(exchangeGoogleCode('c', 'v', reply({}, 400))).rejects.toThrow(/failed/);
  });
});
