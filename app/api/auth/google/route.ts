import { NextResponse } from 'next/server';
import { googleAuthorizeUrl, googleConfigured, pkcePair, PKCE_COOKIE } from '@/lib/auth/google';
import { appUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const base = appUrl(req);
  if (!googleConfigured()) return NextResponse.redirect(`${base}/sign-in?error=google_off`);
  const { verifier, challenge } = pkcePair();
  const res = NextResponse.redirect(googleAuthorizeUrl(`${base}/api/auth/callback`, challenge));
  res.cookies.set(PKCE_COOKIE, verifier, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 600 });
  return res;
}
