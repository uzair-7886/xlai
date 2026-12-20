import { handle, ownedCalculator } from '@/lib/api';
import { store } from '@/lib/store';
import { planOf, UserError } from '@/lib/service';

type Ctx = { params: Promise<{ id: string }> };

const cell = (v: unknown) => {
  let s = v === null || v === undefined ? '' : String(v);
  // Spreadsheet formula injection: visitor-supplied text must not start a formula when opened in Excel.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
};

export const GET = handle<Ctx>(async (_req, { params }) => {
  const { user, calc } = await ownedCalculator((await params).id);
  const plan = await planOf(user.id);
  if (!plan?.csv) throw new UserError('CSV download is part of the Pro plan.', 402);
  const version = calc.liveVersionId ? await store.getVersion(calc.liveVersionId) : (await store.listVersions(calc.id))[0];
  const ins = version?.config?.inputs.filter((i) => i.enabled) ?? [];
  const outs = version?.config?.outputs.filter((o) => o.enabled) ?? [];
  const { rows } = await store.listRuns(calc.id, { limit: 100000 });
  const head = ['Reference', 'Date', 'Name', 'Phone', 'Email', 'Note', ...ins.map((i) => `Input: ${i.label}`), ...outs.map((o) => `Result: ${o.label}`)];
  const lines = [head.map(cell).join(',')];
  for (const r of rows) {
    lines.push([r.referenceNo, r.createdAt, r.contactName, r.contactPhone, r.contactEmail, r.note, ...ins.map((i) => r.inputs[i.id]), ...outs.map((o) => r.outputs[o.id])].map(cell).join(','));
  }
  return new Response(`﻿${lines.join('\r\n')}\r\n`, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${calc.slug}-records.csv"` },
  });
});
