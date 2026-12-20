import { NextResponse } from 'next/server';
import { sessionCookie } from '@/lib/auth';
import { exchangeGoogleCode, PKCE_COOKIE } from '@/lib/auth/google';
import { store } from '@/lib/store';
import { appUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const base = appUrl(req);
  const url = new URL(req.url);
  const fail = (code: string) => {
    const r = NextResponse.redirect(`${base}/sign-in?error=${code}`);
    r.cookies.delete(PKCE_COOKIE);
    return r;
  };
  const code = url.searchParams.get('code');
  const verifier = req.headers.get('cookie')?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${PKCE_COOKIE}=`))?.slice(PKCE_COOKIE.length + 1);
  if (url.searchParams.get('error') || !code || !verifier) return fail('google_failed');
  try {
    const g = await exchangeGoogleCode(code, verifier);
    const existing = await store.getProfileByEmail(g.email);
    const profile = await store.upsertProfile(g.email, existing?.fullName || !g.fullName ? {} : { fullName: g.fullName });
    const c = sessionCookie(profile.id);
    const res = NextResponse.redirect(`${base}/app`);
    res.cookies.set(c.name, c.value, c.options);
    res.cookies.delete(PKCE_COOKIE);
    return res;
  } catch (e) {
    console.error('[auth] google callback failed', e);
    return fail('google_failed');
  }
}
