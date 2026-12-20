import { handle, ownedCalculator } from '@/lib/api';
import { store } from '@/lib/store';

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle<Ctx>(async (_req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  return Response.json({ calculator: await store.updateCalculator(calc.id, { status: 'unpublished' }) });
});
