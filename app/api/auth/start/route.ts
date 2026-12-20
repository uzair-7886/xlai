import { handle, readJson } from '@/lib/api';
import { startSignIn } from '@/lib/auth';

export const POST = handle(async (req) => {
  const { email } = await readJson<{ email?: string }>(req);
  const r = await startSignIn(email ?? '');
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  return Response.json({ ok: true, devCode: r.devCode });
});
