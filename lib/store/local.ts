// Local-mode store: one JSON file plus a files directory under ./data. For development only.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Calculator, Files, Profile, Run, Store, Subscription, SupportRequest, Version } from './types';

const DIR = resolve(process.env.XLAI_DATA_DIR ?? join(process.cwd(), 'data'));
const DB_FILE = join(DIR, 'db.json');

type DB = {
  profiles: Profile[];
  codes: Array<{ email: string; codeHash: string; expiresAt: number }>;
  subscriptions: Subscription[];
  calculators: Calculator[];
  versions: Version[];
  runs: Run[];
  runSeq: number;
  usage: Record<string, number>; // `${ownerId}|${YYYY-MM}`
  support: SupportRequest[];
};

const empty = (): DB => ({ profiles: [], codes: [], subscriptions: [], calculators: [], versions: [], runs: [], runSeq: 0, usage: {}, support: [] });

const g = globalThis as unknown as { __xlaiDb?: DB; __xlaiChain?: Promise<void> };
function db(): DB {
  g.__xlaiDb ??= existsSync(DB_FILE) ? { ...empty(), ...JSON.parse(readFileSync(DB_FILE, 'utf8')) } : empty();
  return g.__xlaiDb as DB;
}
function persist(): Promise<void> {
  g.__xlaiChain = (g.__xlaiChain ?? Promise.resolve()).then(async () => {
    await mkdir(DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    await writeFile(tmp, JSON.stringify(db()));
    await rename(tmp, DB_FILE);
  });
  return g.__xlaiChain;
}
const now = () => new Date().toISOString();
const month = () => new Date().toISOString().slice(0, 7);

export const localStore: Store = {
  async getProfile(id) {
    return db().profiles.find((p) => p.id === id) ?? null;
  },
  async getProfileByEmail(email) {
    return db().profiles.find((p) => p.email === email.toLowerCase()) ?? null;
  },
  async upsertProfile(email, patch = {}) {
    const e = email.toLowerCase();
    let p = db().profiles.find((x) => x.email === e);
    if (!p) {
      const admins = (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((s) => s.trim());
      p = { id: randomUUID(), email: e, timezone: 'UTC', isAdmin: admins.includes(e), createdAt: now() };
      db().profiles.push(p);
    }
    Object.assign(p, patch);
    await persist();
    return p;
  },
  async listProfiles() {
    return db().profiles;
  },
  async saveCode(email, codeHash, expiresAt) {
    db().codes = db().codes.filter((c) => c.email !== email && c.expiresAt > Date.now());
    db().codes.push({ email, codeHash, expiresAt });
    await persist();
  },
  async consumeCode(email, codeHash) {
    const i = db().codes.findIndex((c) => c.email === email && c.codeHash === codeHash && c.expiresAt > Date.now());
    if (i < 0) return false;
    db().codes.splice(i, 1);
    await persist();
    return true;
  },
  async getSubscription(userId) {
    return db().subscriptions.find((s) => s.userId === userId) ?? null;
  },
  async getSubscriptionByProviderId(id) {
    return db().subscriptions.find((s) => s.providerSubscriptionId === id) ?? null;
  },
  async putSubscription(s) {
    const i = db().subscriptions.findIndex((x) => x.userId === s.userId);
    if (i >= 0) db().subscriptions[i] = s;
    else db().subscriptions.push(s);
    await persist();
  },
  async createCalculator(c) {
    if (db().calculators.some((x) => x.slug === c.slug)) throw new Error('That web address is taken');
    const row: Calculator = { ...c, id: randomUUID(), trialRunsUsed: 0, runSeq: 0, createdAt: now(), updatedAt: now() };
    db().calculators.push(row);
    await persist();
    return row;
  },
  async getCalculator(id) {
    return db().calculators.find((c) => c.id === id) ?? null;
  },
  async getCalculatorBySlug(slug) {
    return db().calculators.find((c) => c.slug === slug.toLowerCase()) ?? null;
  },
  async listCalculators(ownerId) {
    return db()
      .calculators.filter((c) => !ownerId || c.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async updateCalculator(id, patch) {
    const c = db().calculators.find((x) => x.id === id);
    if (!c) throw new Error('Calculator not found');
    if (patch.slug && patch.slug !== c.slug && db().calculators.some((x) => x.slug === patch.slug)) throw new Error('That web address is taken');
    Object.assign(c, patch, { updatedAt: now() });
    await persist();
    return c;
  },
  async deleteCalculator(id) {
    const d = db();
    d.calculators = d.calculators.filter((c) => c.id !== id);
    d.versions = d.versions.filter((v) => v.calculatorId !== id);
    d.runs = d.runs.filter((r) => r.calculatorId !== id);
    await persist();
  },
  async createVersion(v) {
    const no = db().versions.filter((x) => x.calculatorId === v.calculatorId).length + 1;
    const row: Version = { ...v, id: randomUUID(), versionNo: no, createdAt: now() };
    db().versions.push(row);
    await persist();
    return row;
  },
  async getVersion(id) {
    return db().versions.find((v) => v.id === id) ?? null;
  },
  async listVersions(calculatorId) {
    return db()
      .versions.filter((v) => v.calculatorId === calculatorId)
      .sort((a, b) => b.versionNo - a.versionNo);
  },
  async updateVersion(id, patch) {
    const v = db().versions.find((x) => x.id === id);
    if (!v) throw new Error('Version not found');
    Object.assign(v, patch);
    await persist();
    return v;
  },
  async addRun(r) {
    const c = db().calculators.find((x) => x.id === r.calculatorId);
    if (!c) throw new Error('Calculator not found');
    c.runSeq += 1; // synchronous, so atomic within one process
    const row: Run = { ...r, id: ++db().runSeq, referenceNo: 1000 + c.runSeq, createdAt: now() };
    db().runs.push(row);
    await persist();
    return row;
  },
  async getRun(calculatorId, referenceNo) {
    return db().runs.find((r) => r.calculatorId === calculatorId && r.referenceNo === referenceNo) ?? null;
  },
  async updateRun(id, patch) {
    const r = db().runs.find((x) => x.id === id);
    if (!r) throw new Error('Record not found');
    Object.assign(r, patch);
    await persist();
    return r;
  },
  async listRuns(calculatorId, { q, from, to, savedOnly, offset = 0, limit = 50 }) {
    const needle = q?.trim().toLowerCase();
    let rows = db().runs.filter((r) => r.calculatorId === calculatorId && (!savedOnly || r.saved));
    if (from) rows = rows.filter((r) => r.createdAt >= from);
    if (to) rows = rows.filter((r) => r.createdAt <= `${to}T23:59:59.999Z`);
    if (needle) rows = rows.filter((r) => [r.contactName, r.contactPhone, r.contactEmail, String(r.referenceNo)].some((x) => x?.toLowerCase().includes(needle)));
    rows.sort((a, b) => b.id - a.id);
    return { rows: rows.slice(offset, offset + limit), total: rows.length };
  },
  async takeQuota(ownerId, limit) {
    const key = `${ownerId}|${month()}`;
    const used = db().usage[key] ?? 0;
    if (used >= limit) return { ok: false, used };
    db().usage[key] = used + 1;
    await persist();
    return { ok: true, used: used + 1 };
  },
  async getUsage(ownerId) {
    return db().usage[`${ownerId}|${month()}`] ?? 0;
  },
  async addSupport(r) {
    const row: SupportRequest = { ...r, id: randomUUID(), status: 'open', createdAt: now() };
    db().support.push(row);
    await persist();
    return row;
  },
  async listSupport() {
    return [...db().support].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async updateSupport(id, patch) {
    const s = db().support.find((x) => x.id === id);
    if (s) Object.assign(s, patch);
    await persist();
  },
};

const safeKey = (key: string) => key.replace(/[^a-zA-Z0-9._-]/g, '_');
export const localFiles: Files = {
  async put(key, bytes) {
    await mkdir(join(DIR, 'files'), { recursive: true });
    await writeFile(join(DIR, 'files', safeKey(key)), bytes);
  },
  async get(key) {
    try {
      return new Uint8Array(await readFile(join(DIR, 'files', safeKey(key))));
    } catch {
      return null;
    }
  },
  async delete(key) {
    await rm(join(DIR, 'files', safeKey(key)), { force: true });
  },
};
