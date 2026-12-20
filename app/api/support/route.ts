import { apiUser, handle } from '@/lib/api';
import { files, store } from '@/lib/store';
import { sendEmail } from '@/lib/email';
import { UserError } from '@/lib/service';

/** "Send this file to our team": a message plus (optionally) the file of one of the owner's versions. */
export const POST = handle(async (req) => {
  const user = await apiUser();
  const b = (await req.json().catch(() => ({}))) as { message?: string; versionId?: string; attachLatest?: boolean };
  const message = (b.message ?? '').trim().slice(0, 2000);
  let fileKey: string | undefined;
  let versionId = b.versionId;
  if (!versionId && b.attachLatest) {
    const mine = await store.listCalculators(user.id);
    const all = (await Promise.all(mine.map((c) => store.listVersions(c.id)))).flat().sort((a, c) => c.createdAt.localeCompare(a.createdAt));
    versionId = all[0]?.id;
  }
  if (versionId) {
    const v = await store.getVersion(versionId);
    const calc = v ? await store.getCalculator(v.calculatorId) : null;
    if (!v || !calc || calc.ownerId !== user.id) throw new UserError('File not found.', 404);
    fileKey = `src/${v.id}.xlsx`;
    if (!(await files.get(fileKey))) fileKey = undefined;
  }
  if (!message && !fileKey) throw new UserError('Please tell us what you need help with.');
  await store.addSupport({ userId: user.id, email: user.email, versionId, kind: 'help', message, fileKey });
  const to = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  if (to) await sendEmail(to, `xlai help request from ${user.email}`, `${message || '(no message)'}\n\nVersion: ${versionId ?? '-'}`).catch((e) => console.error('[support] email failed', e));
  return Response.json({ ok: true });
});
