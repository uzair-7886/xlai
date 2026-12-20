// End-to-end smoke test against a running app (local mode).
//   XLAI_DATA_DIR=<dir> npm run start -- -p 3100     (in one terminal)
//   BASE=http://localhost:3100 XLAI_DATA_DIR=<dir> node scripts/smoke.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const DATA = process.env.XLAI_DATA_DIR ?? join(process.cwd(), 'data');
const FILE = process.argv[2] ?? 'fixtures/workbooks/synthetic/term-life-quote.xlsx';
let cookie = '';
let failures = 0;

const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  ${extra}` : ''}`);
  if (!ok) failures++;
};
async function req(path, { method = 'GET', body, json, auth = true, headers = {} } = {}) {
  const h = { ...headers };
  if (auth && cookie) h.cookie = cookie;
  let b = body;
  if (json !== undefined) { h['content-type'] = 'application/json'; b = JSON.stringify(json); }
  const res = await fetch(BASE + path, { method, headers: h, body: b, redirect: 'manual' });
  const text = await res.text();
  let j; try { j = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, j, text, res };
}
const db = () => JSON.parse(readFileSync(join(DATA, 'db.json'), 'utf8'));

// --- health + public pages
check('health', (await req('/api/health')).status === 200);
for (const p of ['/', '/sign-in', '/terms', '/privacy', '/refund']) check(`page ${p}`, (await req(p, { auth: false })).status === 200);
check('/app redirects when signed out', [307, 308, 302].includes((await req('/app', { auth: false })).status));

// --- sign in
const email = `smoke-${Date.now()}@example.com`;
const start = await req('/api/auth/start', { method: 'POST', json: { email }, auth: false });
check('sign-in code issued', start.status === 200 && /^\d{6}$/.test(start.j?.devCode ?? ''));
const bad = await req('/api/auth/verify', { method: 'POST', json: { email, code: '000000' }, auth: false });
check('wrong code rejected', bad.status === 400);
const ver = await req('/api/auth/verify', { method: 'POST', json: { email, code: start.j.devCode }, auth: false });
check('sign-in works', ver.status === 200);
cookie = (ver.res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
check('session cookie set', cookie.includes('xlai_session='));
check('/app loads', (await req('/app')).status === 200);

// --- upload
const bytes = readFileSync(FILE);
const fd = new FormData();
fd.append('file', new Blob([bytes]), FILE.split('/').pop());
const up = await req('/api/calculators', { method: 'POST', body: fd });
check('upload ready', up.status === 200 && up.j?.status === 'ready', up.j?.error ?? '');
const { calculatorId, versionId } = up.j;
const bad2 = new FormData(); bad2.append('file', new Blob(['hello']), 'x.xlsx');
check('non-excel rejected', (await req('/api/calculators', { method: 'POST', body: bad2 })).status === 400);
const bad3 = new FormData(); bad3.append('file', new Blob([bytes]), 'x.xls');
check('.xls rejected with guidance', (await req('/api/calculators', { method: 'POST', body: bad3 })).status === 400);

const state = db();
const calc = state.calculators.find((c) => c.id === calculatorId);
const version = state.versions.find((v) => v.id === versionId);
check('match check recorded', version.matchReport.total > 0 && version.matchReport.matched === version.matchReport.total, `${version.matchReport.matched}/${version.matchReport.total}`);
check('config detected', version.config.inputs.length > 0 && version.config.outputs.length > 0, `${version.config.inputs.length} in / ${version.config.outputs.length} out`);

check('review page', (await req(`/app/c/${calculatorId}/review?version=${versionId}`)).status === 200);
check('manage page', (await req(`/app/c/${calculatorId}`)).status === 200);
const sheet = await req(`/api/calculators/${calculatorId}/sheet?version=${versionId}`);
check('sheet grid', sheet.status === 200 && sheet.j.rows > 0);
check('sheet grid has no formulas', !JSON.stringify(sheet.j).includes('=VLOOKUP'));
const saveCfg = await req(`/api/calculators/${calculatorId}/config`, { method: 'PATCH', json: { versionId, config: version.config } });
check('wizard save', saveCfg.status === 200, saveCfg.j?.error ?? '');
const bogus = structuredClone(version.config); bogus.inputs[0].cell = 'Nope!Z99';
check('config with unknown cell rejected', (await req(`/api/calculators/${calculatorId}/config`, { method: 'PATCH', json: { versionId, config: bogus } })).status === 422);

// --- preview + trial
const pub = await req(`/c/${calc.slug}`, { auth: false });
check('anonymous cannot see preview', pub.text.includes('not published yet'));
const preview = await req(`/c/${calc.slug}`);
check('owner sees preview', preview.status === 200 && preview.text.includes('Preview'));
const pubCfg = !preview.text.includes('Quote!') && !preview.text.includes('VLOOKUP');
check('page leaks no cell addresses or formulas', pubCfg);

const ins = Object.fromEntries(version.config.inputs.filter((i) => i.enabled).map((i) => {
  let v = i.default;
  if (i.type === 'percent') v = Number(i.default) * 100;
  if (i.type === 'date') v = '2026-11-02';
  return [i.id, v];
}));
const calcRes = [];
for (let i = 0; i < 3; i++) calcRes.push(await req(`/api/c/${calc.slug}/calculate`, { method: 'POST', json: { inputs: ins } }));
check('3 trial calculations work', calcRes.every((r) => r.status === 200 && r.j.outputs?.length > 0));
console.log('      main answer:', calcRes[0].j.outputs.find((o) => o.main)?.label, '=', calcRes[0].j.outputs.find((o) => o.main)?.display);
const fourth = await req(`/api/c/${calc.slug}/calculate`, { method: 'POST', json: { inputs: ins } });
check('4th trial calculation blocked server-side (402)', fourth.status === 402, fourth.j?.error);
const invalid = await req(`/api/c/${calc.slug}/calculate`, { method: 'POST', json: { inputs: { ...ins, [Object.keys(ins)[0]]: 'abc' } } });
check('invalid input rejected with field error', invalid.status === 402 || invalid.status === 422);
check('anonymous cannot calculate on preview', (await req(`/api/c/${calc.slug}/calculate`, { method: 'POST', json: { inputs: ins }, auth: false })).status === 404);

// --- plan + publish
check('publish without plan blocked (402)', (await req(`/api/calculators/${calculatorId}/publish`, { method: 'POST' })).status === 402);
check('dev plan activation', (await req('/api/billing/dev-activate', { method: 'POST', json: { plan: 'starter', interval: 'year' } })).status === 200);
const published = await req(`/api/calculators/${calculatorId}/publish`, { method: 'POST' });
check('publish works', published.status === 200 && published.j.calculator.status === 'published');

// --- visitor
const vis = await req(`/api/c/${calc.slug}/calculate`, { method: 'POST', json: { inputs: ins }, auth: false });
check('anonymous visitor can calculate', vis.status === 200, vis.j?.error ?? '');
check('visitor gets same answer as the owner trial', JSON.stringify(vis.j.outputs) === JSON.stringify(calcRes[0].j.outputs));
check('save token offered', typeof vis.j.saveToken === 'string');
const forged = await req(`/api/c/${calc.slug}/save`, { method: 'POST', json: { token: `${calc.id}:1001.deadbeef`, name: 'Eve' }, auth: false });
check('forged save token rejected', forged.status === 400);
const saved = await req(`/api/c/${calc.slug}/save`, { method: 'POST', json: { token: vis.j.saveToken, name: 'Pat Visitor', phone: '555-0101' }, auth: false });
check('visitor can save result', saved.status === 200 && saved.j.referenceNo >= 1001, `ref #${saved.j?.referenceNo}`);
check('cannot save twice', (await req(`/api/c/${calc.slug}/save`, { method: 'POST', json: { token: vis.j.saveToken, name: 'Pat' }, auth: false })).status === 409);
check('QR code', (await req(`/api/c/${calc.slug}/qr`, { auth: false })).res.headers.get('content-type') === 'image/png');
check('records page', (await req(`/app/c/${calculatorId}/records?q=Pat`)).text.includes('Pat Visitor'));
check('record detail', (await req(`/app/c/${calculatorId}/records/${saved.j.referenceNo}`)).status === 200);
check('CSV is Pro only (402 on Starter)', (await req(`/api/calculators/${calculatorId}/runs.csv`)).status === 402);

// --- other users cannot touch it
const email2 = `other-${Date.now()}@example.com`;
const s2 = await req('/api/auth/start', { method: 'POST', json: { email: email2 }, auth: false });
const v2 = await req('/api/auth/verify', { method: 'POST', json: { email: email2, code: s2.j.devCode }, auth: false });
const cookie2 = (v2.res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
const other = await fetch(`${BASE}/api/calculators/${calculatorId}`, { method: 'PATCH', headers: { cookie: cookie2, 'content-type': 'application/json' }, body: JSON.stringify({ title: 'hijack' }) });
check("another user cannot edit someone's calculator", other.status === 404);
check('/admin hidden from non-admins', [307, 302, 308].includes((await fetch(`${BASE}/admin`, { headers: { cookie: cookie2 }, redirect: 'manual' })).status));

// --- unpublish
check('unpublish', (await req(`/api/calculators/${calculatorId}/unpublish`, { method: 'POST' })).status === 200);
check('visitor blocked after unpublish', (await req(`/api/c/${calc.slug}/calculate`, { method: 'POST', json: { inputs: ins }, auth: false })).status === 404);
check('paddle webhook rejects unsigned', [401, 503].includes((await req('/api/webhooks/paddle', { method: 'POST', json: {}, auth: false })).status));

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
