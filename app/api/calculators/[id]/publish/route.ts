import { handle, ownedCalculator } from '@/lib/api';
import { publish } from '@/lib/service';

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle<Ctx>(async (_req, { params }) => {
  const { user, calc } = await ownedCalculator((await params).id);
  return Response.json({ calculator: await publish(calc, user) });
});
