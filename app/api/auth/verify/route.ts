import { handle, readJson } from '@/lib/api';
import { finishSignIn, setSession } from '@/lib/auth';

export const POST = handle(async (req) => {
  const { email, code } = await readJson<{ email?: string; code?: string }>(req);
  const r = await finishSignIn(email ?? '', code ?? '');
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  await setSession(r.profile.id);
  return Response.json({ ok: true, isNew: r.isNew });
});
