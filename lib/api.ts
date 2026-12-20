import { currentUser } from '@/lib/auth';
import { store, type Calculator, type Profile } from '@/lib/store';
import { UserError } from '@/lib/service';

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wrap a route handler: UserError -> JSON error, anything else -> logged 500 with a plain message. */
export function handle<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof UserError) return Response.json({ error: e.message, fields: e.fields }, { status: e.status });
      console.error('[api]', req.method, new URL(req.url).pathname, e);
      return Response.json({ error: 'Something went wrong on our side. Please try again, or ask us for help.' }, { status: 500 });
    }
  };
}

export async function apiUser(): Promise<Profile> {
  const u = await currentUser();
  if (!u) throw new UserError('Please sign in first.', 401);
  return u;
}

export async function ownedCalculator(id: string): Promise<{ user: Profile; calc: Calculator }> {
  const user = await apiUser();
  const calc = await store.getCalculator(id);
  if (!calc || (calc.ownerId !== user.id && !user.isAdmin)) throw new UserError('Calculator not found.', 404);
  return { user, calc };
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new UserError('That request could not be read.');
  }
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
}
