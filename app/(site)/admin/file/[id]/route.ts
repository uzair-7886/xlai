import { currentUser } from '@/lib/auth';
import { files, store } from '@/lib/store';

type Ctx = { params: Promise<{ id: string }> };

/** Admin-only download of a customer's file attached to a support request. */
export async function GET(_req: Request, { params }: Ctx) {
  const user = await currentUser();
  if (!user?.isAdmin) return new Response('Not found', { status: 404 });
  const { id } = await params;
  const s = (await store.listSupport()).find((x) => x.id === id);
  const bytes = s?.fileKey ? await files.get(s.fileKey) : null;
  if (!s || !bytes) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="support-${s.id.slice(0, 8)}.xlsx"`, 'Cache-Control': 'private, no-store' },
  });
}
