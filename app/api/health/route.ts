import { storeMode } from '@/lib/store';
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ ok: true, mode: storeMode, time: new Date().toISOString() });
}
