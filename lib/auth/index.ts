import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { store, type Profile } from '@/lib/store';
import { sendEmail, emailConfigured } from '@/lib/email';
import { rateLimit } from '@/lib/ratelimit';

const COOKIE = 'xlai_session';
const SESSION_DAYS = 30;
const CODE_MINUTES = 10;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s !== 'change-me-to-a-long-random-string') return s;
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET must be set in production');
  return 'dev-only-insecure-secret';
}
const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');
const hashCode = (email: string, code: string) => createHash('sha256').update(`${email}|${code}|${secret()}`).digest('hex');

/** Short-lived signed token for non-session purposes (e.g. saving a result after calculating). */
export function signToken(payload: string): string {
  return `${payload}.${sign(`t|${payload}`)}`;
}
export function verifyToken(token: string): string | null {
  const i = token.lastIndexOf('.');
  if (i < 0) return null;
  const payload = token.slice(0, i);
  const want = Buffer.from(sign(`t|${payload}`));
  const got = Buffer.from(token.slice(i + 1));
  return want.length === got.length && timingSafeEqual(want, got) ? payload : null;
}

export function makeSessionValue(uid: string): string {
  const payload = Buffer.from(JSON.stringify({ uid, exp: Date.now() + SESSION_DAYS * 86400_000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readSessionValue(v: string | undefined): string | null {
  if (!v) return null;
  const [payload, sig] = v.split('.');
  if (!payload || !sig) return null;
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { uid: string; exp: number };
    return exp > Date.now() ? uid : null;
  } catch {
    return null;
  }
}

export async function currentUser(): Promise<Profile | null> {
  const jar = await cookies();
  const uid = readSessionValue(jar.get(COOKIE)?.value);
  return uid ? store.getProfile(uid) : null;
}

export async function requireUser(): Promise<Profile> {
  const u = await currentUser();
  if (!u) redirect('/sign-in');
  return u;
}

export async function requireAdmin(): Promise<Profile> {
  const u = await requireUser();
  if (!u.isAdmin) redirect('/app');
  return u;
}

export function sessionCookie(uid: string) {
  return { name: COOKIE, value: makeSessionValue(uid), options: { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 } };
}

export async function setSession(uid: string): Promise<void> {
  const c = sessionCookie(uid);
  (await cookies()).set(c.name, c.value, c.options);
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function startSignIn(rawEmail: string): Promise<{ ok: true; devCode?: string } | { ok: false; error: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please type your email address, like name@example.com.' };
  if (!(await rateLimit(`code:${email}`, 5, 600)).ok) return { ok: false, error: 'Too many codes requested. Please wait a few minutes and try again.' };
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await store.saveCode(email, hashCode(email, code), Date.now() + CODE_MINUTES * 60_000);
  await sendEmail(email, `Your xlai sign-in code: ${code}`, `Your sign-in code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you did not ask for it, you can ignore this email.`);
  // Dev convenience only: with no email provider configured and not in production, hand the code back.
  const showDev = !emailConfigured() && process.env.NODE_ENV !== 'production';
  return { ok: true, devCode: showDev ? code : undefined };
}

export async function finishSignIn(rawEmail: string, rawCode: string): Promise<{ ok: true; profile: Profile; isNew: boolean } | { ok: false; error: string }> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.replace(/\s/g, '');
  if (!(await rateLimit(`verify:${email}`, 8, 600)).ok) return { ok: false, error: 'Too many tries. Please request a new code in a few minutes.' };
  if (!/^\d{6}$/.test(code)) return { ok: false, error: 'The code is 6 numbers.' };
  if (!(await store.consumeCode(email, hashCode(email, code)))) return { ok: false, error: 'That code is not right, or it has expired. Please ask for a new one.' };
  const existing = await store.getProfileByEmail(email);
  const profile = await store.upsertProfile(email);
  return { ok: true, profile, isNew: !existing };
}
