import { handle, ownedCalculator, readJson } from '@/lib/api';
import { store, files, type Calculator } from '@/lib/store';
import { UserError, validSlug } from '@/lib/service';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  const b = await readJson<{ title?: string; description?: string; slug?: string; saveMode?: Calculator['saveMode']; branding?: Calculator['branding'] }>(req);
  const patch: Partial<Calculator> = {};
  if (b.title !== undefined) {
    if (!b.title.trim()) throw new UserError('Please give your calculator a name.');
    patch.title = b.title.trim().slice(0, 120);
  }
  if (b.description !== undefined) patch.description = b.description.trim().slice(0, 500);
  if (b.slug !== undefined) {
    const s = b.slug.trim().toLowerCase();
    if (!validSlug(s)) throw new UserError('The web address can use letters, numbers and dashes (at least 3 characters).');
    patch.slug = s;
  }
  if (b.saveMode) {
    if (!['off', 'optional', 'required'].includes(b.saveMode)) throw new UserError('Unknown save setting.');
    patch.saveMode = b.saveMode;
  }
  if (b.branding) {
    const color = b.branding.color && /^#[0-9a-fA-F]{6}$/.test(b.branding.color) ? b.branding.color : undefined;
    patch.branding = { color, hideBadge: !!b.branding.hideBadge, contactEmail: b.branding.contactEmail?.trim().slice(0, 160) || undefined };
  }
  try {
    return Response.json({ calculator: await store.updateCalculator(calc.id, patch) });
  } catch (e) {
    throw new UserError((e as Error).message);
  }
});

export const DELETE = handle<Ctx>(async (req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  const { confirm } = await readJson<{ confirm?: string }>(req);
  if (confirm?.trim().toLowerCase() !== calc.slug) throw new UserError('Type the web address of this calculator to confirm.');
  for (const v of await store.listVersions(calc.id)) {
    await files.delete(`src/${v.id}.xlsx`);
    await files.delete(`models/${v.id}`);
  }
  await store.deleteCalculator(calc.id);
  return Response.json({ ok: true });
});
