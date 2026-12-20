import { createHash, randomBytes } from 'node:crypto';
import { engine } from '@/lib/engine';
import type { EngineModel, CellValue } from '@/lib/engine/types';
import { readWorkbook } from '@/lib/workbook/read';
import { preflight } from '@/lib/workbook/preflight';
import { detect, humanise } from '@/lib/detect';
import { matchCheck, scoreAnswers } from '@/lib/match-check';
import { files, store, type Calculator, type Profile, type Run, type Subscription, type Version } from '@/lib/store';
import { PLANS, PREVIEW_DAYS, TRIAL_TEST_RUNS, type Plan } from '@/lib/plans';
import { formatValue, dateToSerial } from '@/lib/format';
import type { CalcConfig, InputField, OutputField } from '@/lib/types';
import { cleanOverrides } from '@/lib/trace';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export class UserError extends Error {
  constructor(message: string, readonly status = 400, readonly fields?: Record<string, string>) {
    super(message);
  }
}

// ---------- entitlements ----------
export function activePlan(sub: Subscription | null): Plan | null {
  if (!sub) return null;
  if (sub.status === 'active' || sub.status === 'past_due') return PLANS[sub.plan];
  if (sub.status === 'canceled' && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > new Date()) return PLANS[sub.plan];
  return null;
}
export async function planOf(userId: string): Promise<Plan | null> {
  return activePlan(await store.getSubscription(userId));
}

// ---------- slug ----------
export function slugify(s: string): string {
  const base = s.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return base || 'calculator';
}
export function validSlug(s: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/.test(s) && !['app', 'api', 'admin', 'c', 'sign-in', 'sign-out', 'pricing', 'demo'].includes(s);
}
async function freeSlug(title: string): Promise<string> {
  const base = slugify(title);
  if (!(await store.getCalculatorBySlug(base))) return base;
  for (let i = 0; i < 20; i++) {
    const s = `${base}-${randomBytes(2).toString('hex')}`;
    if (!(await store.getCalculatorBySlug(s))) return s;
  }
  throw new UserError('Could not make a web address. Please try again.');
}

// ---------- model cache ----------
const MODEL_CACHE_MAX = 25;
const g = globalThis as unknown as { __xlaiModels?: Map<string, EngineModel> };
const cache = (g.__xlaiModels ??= new Map());

/** Forget a cached model, e.g. after overrides changed, so no stale fixed value survives in memory. */
export function dropModel(versionId: string): void {
  cache.delete(versionId);
}

export async function getModel(version: Version): Promise<EngineModel> {
  const hit = cache.get(version.id);
  if (hit) {
    cache.delete(version.id);
    cache.set(version.id, hit); // LRU touch
    return hit;
  }
  const bytes = await files.get(`models/${version.id}`);
  if (!bytes) throw new UserError('This calculator is not ready. Please upload your file again.', 500);
  const model = engine.deserialize(bytes);
  cache.set(version.id, model);
  if (cache.size > MODEL_CACHE_MAX) cache.delete(cache.keys().next().value as string);
  return model;
}

// ---------- ingest (upload -> preview) ----------
function carryOver(next: CalcConfig, prev: CalcConfig | undefined): CalcConfig {
  if (!prev) return next;
  const byCell = <T extends { cell: string }>(xs: T[]) => new Map(xs.map((x) => [x.cell, x]));
  const pi = byCell(prev.inputs);
  const po = byCell(prev.outputs);
  return {
    ...next,
    overrides: prev.overrides,
    overridesAt: prev.overridesAt,
    title: prev.title,
    description: prev.description,
    inputs: next.inputs.map((i) => {
      const p = pi.get(i.cell);
      return p ? { ...i, label: p.label, unit: p.unit, help: p.help, type: p.type, enabled: p.enabled, required: p.required, needsReview: false } : i;
    }),
    outputs: next.outputs.map((o) => {
      const p = po.get(o.cell);
      return p ? { ...o, label: p.label, main: p.main, enabled: p.enabled, needsReview: false } : o;
    }),
  };
}

export async function ingestUpload(owner: Profile, filename: string, bytes: Uint8Array, calculatorId?: string): Promise<{ calculator: Calculator; version: Version }> {
  if (!/\.(xlsx|xlsm)$/i.test(filename)) {
    throw new UserError('Please choose an Excel file ending in .xlsx. If yours is .xls: in Excel choose File, Save As, Excel Workbook (.xlsx), then upload that.');
  }
  if (bytes.length > MAX_UPLOAD_BYTES) throw new UserError('That file is bigger than 5 MB. Please contact us and we will help.', 413);
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new UserError('That does not look like an Excel file. Please choose the file you saved from Excel.');

  let calc: Calculator | null = null;
  let prevVersion: Version | undefined;
  if (calculatorId) {
    calc = await store.getCalculator(calculatorId);
    if (!calc || calc.ownerId !== owner.id) throw new UserError('Calculator not found', 404);
    prevVersion = (await store.listVersions(calc.id)).find((v) => v.status === 'ready' && v.config);
  }
  const title = humanise(filename.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ')).replace(/\b\w/g, (c) => c.toUpperCase());
  if (!calc) {
    calc = await store.createCalculator({
      ownerId: owner.id,
      slug: await freeSlug(title),
      title,
      description: '',
      status: 'draft',
      saveMode: 'optional',
      branding: {},
      previewExpiresAt: new Date(Date.now() + PREVIEW_DAYS * 86400_000).toISOString(),
    });
  }

  const sha = createHash('sha256').update(bytes).digest('hex');
  const version = await store.createVersion({ calculatorId: calc.id, sourceFilename: filename, sourceSha256: sha, engine: engine.name, engineVersion: engine.version, status: 'processing' });
  await files.put(`src/${version.id}.xlsx`, bytes);

  try {
    const wb = await readWorkbook(bytes);
    const pf = await preflight(bytes, wb, engine);
    if (!pf.ok) {
      const msg = pf.findings.filter((f) => f.severity === 'block').map((f) => f.message).join(' ');
      const v = await store.updateVersion(version.id, { status: 'failed', preflight: pf, error: msg });
      return { calculator: calc, version: v };
    }
    const model = await engine.load(bytes, { formulas: wb.formulas, timezone: owner.timezone });
    let mc = matchCheck(wb, model);
    const det = detect(wb, calc.title);
    const cfg = carryOver(det.config, prevVersion?.config);
    cfg.overrides = cleanOverrides(wb, cfg, cfg.overrides);
    if (!cfg.overrides) cfg.overridesAt = undefined;
    mc = scoreAnswers(mc, wb, model, cfg.outputs.map((o) => o.cell));
    await files.put(`models/${version.id}`, model.serialize());
    const v = await store.updateVersion(version.id, { status: 'ready', preflight: pf, detection: det, config: cfg, matchReport: mc });
    // First upload: title from the sheet's own title if the detector found a heading is a later nicety.
    if (calc.status === 'draft' && !calculatorId) calc = await store.updateCalculator(calc.id, { status: 'preview' });
    return { calculator: calc, version: v };
  } catch (e) {
    console.error('[ingest] failed', e);
    const v = await store.updateVersion(version.id, { status: 'failed', error: 'We could not read this file. Please send it to our team and we will fix it for you.' });
    return { calculator: calc, version: v };
  }
}

// ---------- calculate ----------
type Raw = Record<string, unknown>;

function coerce(f: InputField, raw: unknown): { value: CellValue; shown: unknown } | { error: string } {
  const blank = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
  if (blank) return f.required ? { error: 'Please fill this in.' } : { value: null, shown: null };
  const num = (): number | null => {
    const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/[,\s$€£]/g, '').replace(/%$/, ''));
    return Number.isFinite(n) ? n : null;
  };
  switch (f.type) {
    case 'number':
    case 'currency': {
      const n = num();
      if (n === null) return { error: 'Please type a number.' };
      return range(f, n, n);
    }
    case 'percent': {
      const n = num();
      if (n === null) return { error: 'Please type a number, like 6.5.' };
      return range(f, n / 100, n);
    }
    case 'date': {
      const s = String(raw);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) return { error: 'Please choose a date.' };
      return { value: dateToSerial(s), shown: s };
    }
    case 'yesno': {
      const s = String(raw).toLowerCase();
      const yes = ['yes', 'true', '1'].includes(s);
      const no = ['no', 'false', '0'].includes(s);
      if (!yes && !no) return { error: 'Please choose Yes or No.' };
      if (f.valueType === 'boolean') return { value: yes, shown: yes ? 'Yes' : 'No' };
      const match = f.options?.find((o) => o.toLowerCase() === (yes ? 'yes' : 'no') || o.toLowerCase() === (yes ? 'true' : 'false'));
      return { value: match ?? (yes ? 'Yes' : 'No'), shown: yes ? 'Yes' : 'No' };
    }
    case 'choice': {
      const s = String(raw);
      const opt = f.options?.find((o) => o === s);
      if (opt === undefined) return { error: 'Please choose one of the options.' };
      return { value: f.valueType === 'number' ? Number(opt) : opt, shown: opt };
    }
    default: {
      const s = String(raw).slice(0, 200);
      return { value: s, shown: s };
    }
  }
}
function range(f: InputField, value: number, shown: number): { value: CellValue; shown: unknown } | { error: string } {
  if (f.min !== undefined && value < f.min) return { error: `Please use ${f.type === 'percent' ? f.min * 100 : f.min} or more.` };
  if (f.max !== undefined && value > f.max) return { error: `Please use ${f.type === 'percent' ? f.max * 100 : f.max} or less.` };
  return { value, shown };
}

export type CalcOutput = { id: string; label: string; display: string; main: boolean; unavailable: boolean };
export type CalcResult = { outputs: CalcOutput[]; raw: Record<string, unknown> };

/** Pure: set every enabled input, evaluate, read every enabled output. One synchronous block, so a cached model never leaks state. */
export function runModel(model: EngineModel, cfg: CalcConfig, body: Raw): CalcResult {
  const errors: Record<string, string> = {};
  const toSet: Array<[InputField, CellValue, unknown]> = [];
  for (const f of cfg.inputs.filter((i) => i.enabled)) {
    const r = coerce(f, body[f.id]);
    if ('error' in r) errors[f.id] = r.error;
    else toSet.push([f, r.value, r.shown]);
  }
  if (Object.keys(errors).length) throw new UserError('Please check the boxes marked below.', 422, errors);

  // Owner-set fixed values first; shown inputs then win if a cell is both.
  for (const [cell, v] of Object.entries(cfg.overrides ?? {})) {
    const k = cell.lastIndexOf('!');
    model.setValue(cell.slice(0, k), cell.slice(k + 1), v);
  }
  const shown: Record<string, unknown> = {};
  for (const [f, value, s] of toSet) {
    const k = f.cell.lastIndexOf('!');
    model.setValue(f.cell.slice(0, k), f.cell.slice(k + 1), value);
    shown[f.id] = s;
  }
  model.evaluate();
  const outputs: CalcOutput[] = [];
  const raw: Record<string, unknown> = {};
  for (const o of cfg.outputs.filter((x: OutputField) => x.enabled)) {
    const k = o.cell.lastIndexOf('!');
    const v = model.getValue(o.cell.slice(0, k), o.cell.slice(k + 1));
    const unavailable = typeof v === 'object' && v !== null;
    outputs.push({ id: o.id, label: o.label, display: unavailable ? 'Not available' : formatValue(v, o.format), main: !!o.main, unavailable });
    raw[o.id] = unavailable ? null : v;
  }
  return { outputs, raw: { inputs: shown, outputs: raw } };
}

export type Viewer = { user: Profile | null };
export type CalcRequest = { inputs: Raw; save?: { name?: string; phone?: string; email?: string; note?: string } };

export async function calculate(calc: Calculator, viewer: Viewer, req: CalcRequest): Promise<{ result: CalcResult; run: Run }> {
  const isOwner = !!viewer.user && viewer.user.id === calc.ownerId;
  const plan = await planOf(calc.ownerId);
  let source: Run['source'];

  if (calc.status === 'published') {
    if (!plan) throw new UserError('This calculator is temporarily unavailable.', 503);
    source = isOwner ? 'owner' : 'public';
  } else if (calc.status === 'preview') {
    if (!isOwner) throw new UserError('This calculator is not published yet.', 404);
    source = plan ? 'owner' : 'trial';
  } else {
    throw new UserError('This calculator is not available.', 404);
  }
  if (!calc.liveVersionId) {
    // Preview uses the newest ready version.
    const latest = (await store.listVersions(calc.id)).find((v) => v.status === 'ready');
    if (!latest) throw new UserError('This calculator is not ready yet.', 409);
    calc = { ...calc, liveVersionId: latest.id };
  }
  const version = await store.getVersion(calc.liveVersionId!);
  if (!version?.config) throw new UserError('This calculator is not ready yet.', 409);

  if (calc.saveMode === 'required' && source === 'public') {
    const s = req.save ?? {};
    if (!s.name?.trim() || !(s.phone?.trim() || s.email?.trim())) throw new UserError('Please add your name and a phone or email so the result can be saved.', 422, { name: 'Required', contact: 'Required' });
  }

  // Validate and compute first, so a typo never uses up a trial run or quota.
  const model = await getModel(version);
  const result = runModel(model, version.config, req.inputs);

  if (source === 'trial') {
    const fresh = (await store.getCalculator(calc.id))!;
    if (fresh.trialRunsUsed >= TRIAL_TEST_RUNS) throw new UserError('Your free test calculations are used up. Choose a plan to keep going.', 402);
    await store.updateCalculator(calc.id, { trialRunsUsed: fresh.trialRunsUsed + 1 });
  } else if (calc.status === 'published' && plan) {
    const q = await store.takeQuota(calc.ownerId, plan.runsPerMonth);
    if (!q.ok) throw new UserError('This calculator is busy. Please try again later.', 503);
  }

  const s = req.save && calc.saveMode !== 'off' ? req.save : undefined;
  const run = await store.addRun({
    calculatorId: calc.id,
    versionId: version.id,
    source,
    inputs: (result.raw as { inputs: Record<string, unknown> }).inputs,
    outputs: (result.raw as { outputs: Record<string, unknown> }).outputs,
    saved: !!(s && (s.name || s.phone || s.email)),
    contactName: s?.name?.trim().slice(0, 120) || undefined,
    contactPhone: s?.phone?.trim().slice(0, 40) || undefined,
    contactEmail: s?.email?.trim().slice(0, 160) || undefined,
    note: s?.note?.trim().slice(0, 500) || undefined,
  });
  return { result, run };
}

// ---------- publish ----------
export async function publish(calc: Calculator, owner: Profile): Promise<Calculator> {
  const plan = await planOf(owner.id);
  if (!plan) throw new UserError('Choose a plan to make your calculator live.', 402);
  const mine = (await store.listCalculators(owner.id)).filter((c) => c.status === 'published' && c.id !== calc.id);
  if (mine.length >= plan.calculators) throw new UserError(`Your ${plan.name} plan includes ${plan.calculators} live calculator${plan.calculators === 1 ? '' : 's'}. Switch one off or upgrade.`, 402);
  const version = (await store.listVersions(calc.id)).find((v) => v.status === 'ready');
  if (!version) throw new UserError('Upload a file that finishes checking before you publish.', 409);
  return store.updateCalculator(calc.id, { status: 'published', liveVersionId: version.id, publishedAt: new Date().toISOString() });
}

/** Does this config still make sense for the visitor form? Used by the wizard before saving. */
export function validateConfig(cfg: CalcConfig): string | null {
  const ins = cfg.inputs.filter((i) => i.enabled);
  const outs = cfg.outputs.filter((o) => o.enabled);
  if (!cfg.title.trim()) return 'Please give your calculator a name.';
  if (ins.length === 0) return 'Pick at least one box for people to fill in.';
  if (outs.length === 0) return 'Pick at least one result to show.';
  if (!outs.some((o) => o.main)) return 'Pick one result to show biggest.';
  if (new Set([...cfg.inputs, ...cfg.outputs].map((x) => x.id)).size !== cfg.inputs.length + cfg.outputs.length) return 'Duplicate field ids.';
  return null;
}
