import QRCode from 'qrcode';
import { store } from '@/lib/store';
import { appUrl } from '@/lib/url';

type Ctx = { params: Promise<{ slug: string }> };

/** PNG QR code for a published calculator's link (for business cards, flyers, counters). */
export async function GET(req: Request, { params }: Ctx) {
  const { slug } = await params;
  const calc = await store.getCalculatorBySlug(slug);
  if (!calc || calc.status !== 'published') return new Response('Not found', { status: 404 });
  const png = await QRCode.toBuffer(`${appUrl(req)}/c/${calc.slug}`, { width: 900, margin: 2, errorCorrectionLevel: 'M' });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Content-Disposition': `inline; filename="${calc.slug}-qr.png"`, 'Cache-Control': 'public, max-age=3600' } });
}
