import { clientIp, handle, readJson } from '@/lib/api';
import { currentUser, signToken } from '@/lib/auth';
import { store } from '@/lib/store';
import { calculate, UserError, type CalcRequest } from '@/lib/service';
import { rateLimit } from '@/lib/ratelimit';

type Ctx = { params: Promise<{ slug: string }> };
export const maxDuration = 30;

export const POST = handle<Ctx>(async (req, { params }) => {
  const { slug } = await params;
  const calc = await store.getCalculatorBySlug(slug);
  if (!calc) throw new UserError('This calculator was not found.', 404);
  // 30 calculations a minute per visitor per calculator.
  if (!(await rateLimit(`calc:${calc.id}:${clientIp(req)}`, 30, 60)).ok) throw new UserError('Too many tries. Please wait a minute.', 429);
  const body = await readJson<CalcRequest>(req);
  if (typeof body.inputs !== 'object' || body.inputs === null || Array.isArray(body.inputs)) throw new UserError('Nothing to calculate.');
  const { result, run } = await calculate(calc, { user: await currentUser() }, body);
  const saveToken = !run.saved && calc.saveMode !== 'off' ? signToken(`${calc.id}:${run.referenceNo}`) : undefined;
  return Response.json({ outputs: result.outputs, referenceNo: run.saved ? run.referenceNo : undefined, saveToken });
});
