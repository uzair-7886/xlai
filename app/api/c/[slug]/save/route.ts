import { handle, readJson } from '@/lib/api';
import { verifyToken } from '@/lib/auth';
import { store } from '@/lib/store';
import { UserError } from '@/lib/service';

type Ctx = { params: Promise<{ slug: string }> };

/** Save a result after seeing it. The token proves the caller made that calculation. */
export const POST = handle<Ctx>(async (req, { params }) => {
  const { slug } = await params;
  const b = await readJson<{ token?: string; name?: string; phone?: string; email?: string; note?: string }>(req);
  const calc = await store.getCalculatorBySlug(slug);
  const payload = b.token ? verifyToken(b.token) : null;
  if (!calc || !payload || calc.saveMode === 'off') throw new UserError('This result can no longer be saved.', 400);
  const [calcId, runId] = payload.split(':');
  if (calcId !== calc.id) throw new UserError('This result can no longer be saved.', 400);
  if (!b.name?.trim() && !b.phone?.trim() && !b.email?.trim()) throw new UserError('Please add your name, phone or email.', 422);
  if (b.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())) throw new UserError('That email does not look right.', 422);
  const run = await store.getRun(calc.id, Number(runId));
  if (!run || run.saved) throw new UserError('This result was already saved.', 409);
  const updated = await store.updateRun(run.id, {
    saved: true,
    contactName: b.name?.trim().slice(0, 120) || undefined,
    contactPhone: b.phone?.trim().slice(0, 40) || undefined,
    contactEmail: b.email?.trim().slice(0, 160) || undefined,
    note: b.note?.trim().slice(0, 500) || undefined,
  });
  return Response.json({ ok: true, referenceNo: updated.referenceNo });
});
