// Records the "how to use xlai" demo video by driving the real app in a real browser.
//   npm run build
//   SESSION_SECRET=demo XLAI_DATA_DIR=<fresh dir> PADDLE_API_KEY= ... npm run start -- -p 3100   (isolated copy of the app)
//   SESSION_SECRET=demo XLAI_DATA_DIR=<same dir> BASE=http://localhost:3100 OUT=public/demo node scripts/record-demo.mjs
import { chromium } from 'playwright';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash, createHmac } from 'node:crypto';
import { join, resolve } from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const OUT = resolve(process.env.OUT ?? 'public/demo');
const FILE = resolve('fixtures/workbooks/synthetic/auto-insurance-premium.xlsx');
const TMP = resolve(process.env.TMPVID ?? '.demo-video');
const W = 1280, H = 720;
const email = 'maria@brightquote.example'; // same on screen every time

// The app emails the code. For the recording we read it back from the demo database (it only stores a salted hash).
function lookupCode() {
  const db = JSON.parse(readFileSync(join(process.env.XLAI_DATA_DIR, 'db.json'), 'utf8'));
  const row = [...db.codes].reverse().find((c) => c.email === email);
  for (let i = 0; i < 1e6; i++) {
    const c = String(i).padStart(6, '0');
    if (createHash('sha256').update(`${email}|${c}|${process.env.SESSION_SECRET}`).digest('hex') === row.codeHash) return c;
  }
  throw new Error('code not found');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } }, deviceScaleFactor: 1 });
// No product tour in the video, and a visible cursor + caption bar on every page.
await ctx.addInitScript(() => {
  try { for (const k of ['dashboard', 'setup', 'manage', 'records', 'billing']) localStorage.setItem(`xlai-tour-${k}`, '1'); } catch {}
  const boot = () => {
    if (document.getElementById('demo-cursor')) return;
    const st = document.createElement('style');
    st.textContent = `
      #demo-cursor{position:fixed;z-index:2147483646;width:22px;height:22px;margin:-4px 0 0 -4px;pointer-events:none;transition:transform .06s;left:0;top:0}
      #demo-cap{position:fixed;z-index:2147483647;left:50%;bottom:22px;transform:translateX(-50%);max-width:70%;display:flex;gap:12px;align-items:center;background:rgba(16,24,40,.92);color:#fff;padding:12px 20px;border-radius:14px;font:600 20px/1.3 Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);pointer-events:none}
      #demo-cap b{background:#0f7a4a;border-radius:999px;min-width:30px;height:30px;display:grid;place-items:center;font-size:16px}
      #demo-cap span{font-weight:500;opacity:.92}
      .help-fab,[data-tour="help"]{display:none!important}`;
    document.head.appendChild(st);
    const c = document.createElement('div');
    c.id = 'demo-cursor';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 2 L3 19 L8 14.5 L11.5 21.5 L14.2 20.3 L10.8 13.5 L17.5 13 Z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    const saved = sessionStorage.getItem('demo-cap');
    if (saved) window.__cap(...JSON.parse(saved));
  };
  window.__cap = (n, head, sub) => {
    sessionStorage.setItem('demo-cap', JSON.stringify([n, head, sub]));
    let el = document.getElementById('demo-cap');
    if (!el) { el = document.createElement('div'); el.id = 'demo-cap'; document.body.appendChild(el); }
    el.innerHTML = `${n ? `<b>${n}</b>` : ''}<div>${head}${sub ? `<br><span>${sub}</span>` : ''}</div>`;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
});

const page = await ctx.newPage();
// Production servers have no instant-activate shortcut, so the plan comes from a real, signed Paddle-style webhook,
// exactly the path a real purchase takes. (Server needs PADDLE_WEBHOOK_SECRET=demo_whsec and PADDLE_PRICE_STARTER_YEAR=pri_sy.)
const WH = process.env.PADDLE_WEBHOOK_SECRET ?? 'demo_whsec';
await page.route('**/api/billing/dev-activate', async (route) => {
  const db = JSON.parse(readFileSync(join(process.env.XLAI_DATA_DIR, 'db.json'), 'utf8'));
  const uid = db.profiles.find((p) => p.email === email).id;
  const body = JSON.stringify({ event_type: 'subscription.created', data: { id: 'sub_demo1', status: 'active', customer_id: 'ctm_demo', custom_data: { user_id: uid }, items: [{ price: { id: 'pri_sy' } }], current_billing_period: { ends_at: new Date(Date.now() + 365 * 864e5).toISOString() } } });
  const ts = Math.floor(Date.now() / 1000);
  const h1 = createHmac('sha256', WH).update(`${ts}:${body}`).digest('hex');
  const r = await fetch(BASE + '/api/webhooks/paddle', { method: 'POST', headers: { 'content-type': 'application/json', 'paddle-signature': `ts=${ts};h1=${h1}` }, body });
  await route.fulfill({ status: r.ok ? 200 : 500, contentType: 'application/json', body: JSON.stringify({ ok: r.ok }) });
});
let lastMouse = { x: W / 2, y: H / 2 };
const cap = async (n, head, sub = '') => {
  for (let i = 0; ; i++) {
    try { await page.evaluate(([a, b, c]) => window.__cap(a, b, c), [n, head, sub]); return; } catch (e) { if (i >= 5) throw e; await sleep(900); }
  }
};
async function glide(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const x = b.x + Math.min(b.width / 2, 60 + b.width * 0.15), y = b.y + b.height / 2;
  await page.mouse.move(x, y, { steps: 28 });
  lastMouse = { x, y };
  await sleep(350);
  return loc;
}
async function click(loc, after = 700) {
  // The dev server can reload the page once while it compiles; retry instead of failing.
  for (let i = 0; ; i++) {
    try { await glide(loc); await loc.click({ timeout: 8000 }); break; } catch (e) { if (i >= 4) throw e; await sleep(1200); }
  }
  await sleep(after);
}
async function type(loc, text, delay = 85) { await glide(loc); await loc.click(); await loc.fill(''); await loc.pressSequentially(text, { delay }); await sleep(400); }
const settle = async () => { await page.waitForLoadState('networkidle').catch(() => {}); await sleep(600); };

// 1. Landing -> sign in
await page.goto(BASE + '/');
await settle();
await cap(1, 'Start at xlai', 'Excel in. Calculator out.');
await sleep(2800);
await click(page.getByRole('link', { name: 'Upload my Excel' }).first(), 900);
await settle();
await cap(1, 'Sign in with an email code or Google', 'No password to remember.');
await type(page.locator('#email'), email);
await click(page.getByRole('button', { name: 'Email me a code' }), 1200);
await page.locator('#code').waitFor();
const code = lookupCode();
await page.evaluate(() => document.querySelectorAll('.notice.warn').forEach((n) => { n.style.display = 'none'; }));
await cap(1, 'Enter the 6-digit code from your email');
await type(page.locator('#code'), code, 140);
await click(page.getByRole('button', { name: 'Sign in' }), 1200);
await page.waitForURL('**/app');
await settle();

// 2. Upload
await cap(2, 'Upload your Excel file', 'Drop it here, or browse. Your formulas stay private.');
await sleep(2500);
await glide(page.locator('.dropzone'));
await sleep(600);
await page.locator('input[type=file]').setInputFiles(FILE);
await cap(2, 'Reading your file…', 'Checking formulas and comparing with Excel');
await page.waitForURL('**/review**', { timeout: 60000 });
await settle();

// 3. Set up
await cap(3, 'We found the boxes and the results', 'Check the names people will see');
await sleep(3500);
await glide(page.locator('[data-tour="setup-match"]'));
await cap(3, 'Proof it matches your Excel', 'Every result is recalculated and compared');
await sleep(3500);
await cap(3, 'Rename, change types, add units', 'Untick anything you do not want shown');
const firstLabel = page.locator('[aria-label="Inputs"] input[aria-label="Label"]').first();
await glide(firstLabel);
await sleep(900);
await cap(3, 'Choose the main result', 'It is shown biggest to your visitors');
await glide(page.locator('[aria-label="Results"] input[type=radio]').first());
await sleep(2800);
await cap(3, 'Missing something? Open your sheet', 'Click a cell and make it an input or a result');
await click(page.getByRole('button', { name: 'Show my sheet' }), 2800);
await click(page.getByRole('button', { name: 'Close' }), 600);
// 4. Fixed values: change a rate, see the effect, then put it back
await cap(4, 'Rates and fees live in Fixed values', 'Values stored in your file that feed the results');
await click(page.getByRole('tab', { name: /Fixed values/ }), 1200);
await sleep(2200);
await cap(4, 'Change a rate across the whole tool', 'Your Excel file is not touched');
const rate = page.getByLabel('Use instead: Rate per $ of value');
await type(rate, '0.025', 160);
await sleep(900);
await click(page.getByRole('button', { name: 'Apply values' }), 1500);
await page.getByText('Effect on your results').waitFor();
await cap(4, 'See the effect on every result', 'Before and after, so nothing changes by surprise');
await sleep(4200);
await click(page.getByRole('button', { name: 'Reset all' }), 700);
await click(page.getByRole('button', { name: 'Apply values' }), 1400);
await cap(4, 'Reset any time', 'Match Check always compares with your original Excel');
await sleep(2600);
await click(page.getByRole('tab', { name: /Inputs/ }), 600);
await cap(3, 'Save and preview');
await click(page.getByRole('button', { name: 'Save and preview' }), 800);
await page.waitForURL('**/app/c/*?saved=1');
await settle();
const calcPath = new URL(page.url()).pathname;

// 5. Check the formulas
await cap(5, 'Check the formulas yourself', 'Inspect formulas is read-only');
await sleep(2200);
await click(page.getByRole('button', { name: 'Inspect formulas' }), 1800);
const dlg = page.getByRole('dialog', { name: 'Inspect formulas' });
await dlg.getByText('What feeds this cell').waitFor();
await cap(5, 'Click a result to see its formula', 'And everything that feeds it');
await sleep(3800);
await click(dlg.locator('.tr-caret:not([disabled])').first(), 1200);
await cap(5, 'Trace it back to the raw numbers', 'Expand each step to follow the logic');
await sleep(3800);
await click(dlg.getByRole('button', { name: 'Close' }), 700);

// 6. Try it
await cap(6, 'Try your tool', 'Exactly what your visitors will see');
await sleep(2200);
const href = await page.locator('[data-tour="m-open"] a.btn-primary').getAttribute('href');
await glide(page.locator('[data-tour="m-open"] a.btn-primary'));
await sleep(900);
await page.goto(BASE + href);
await settle();
const first = page.locator('.calc-fields input.input').first();
await type(first, '29');
await click(page.getByRole('button', { name: 'Calculate' }), 1400);
await cap(6, 'Your result, instantly', 'Same result as your Excel file');
await sleep(4200);

// 5. Plan and go live
await page.goto(BASE + '/app/billing');
await settle();
await cap(7, 'Pick a plan to go live', 'Previewing is free. You pay only to publish.');
await sleep(2600);
await click(page.getByRole('button', { name: /Choose Starter/ }), 1500);
await page.getByText('Your plan').first().waitFor();
await sleep(1500);
await page.goto(BASE + calcPath);
await settle();
await cap(7, 'Make it live', 'One click');
await click(page.getByRole('button', { name: 'Make my tool live' }), 1800);
await page.getByText('Share').first().waitFor();
await settle();

// 6. Share
await cap(8, 'Share it anywhere', 'Copy the link, send on WhatsApp, download a QR code, or embed it');
await sleep(1500);
await glide(page.getByRole('button', { name: 'Copy link' }));
await sleep(2800);
await glide(page.getByRole('link', { name: 'WhatsApp' }));
await sleep(1800);
await glide(page.getByRole('link', { name: 'Download QR code' }));
await sleep(2200);

// 7. A visitor uses it and saves a result
await cap(9, 'Visitors get the same tool on any phone');
await page.goto(BASE + href);
await settle();
await sleep(1800);
await type(page.locator('.calc-fields input.input').first(), '41');
await click(page.getByRole('button', { name: 'Calculate' }), 1500);
await cap(9, 'They can save their result', 'Name and phone or email');
await sleep(1500);
await type(page.locator('#c-name'), 'Sam Carter', 70);
await type(page.locator('#c-phone'), '+1 555 0147', 70);
await click(page.getByRole('button', { name: 'Save this result' }), 1500);
await sleep(2000);

// 8. Records
await page.goto(BASE + calcPath + '/records');
await settle();
await cap(10, 'Every saved result is in Records', 'Search, filter, open, print, export CSV');
await sleep(2500);
await glide(page.locator('table.t tbody tr').first());
await sleep(3000);
await page.goto(BASE + '/app');
await settle();
await cap('', 'That is xlai', 'Upload. Check. Share. Keep every result.');
await sleep(4500);

const videoPath = await page.video().path();
await ctx.close();
await browser.close();

mkdirSync(OUT, { recursive: true });
copyFileSync(videoPath, join(OUT, 'xlai-demo.webm'));
console.log('saved', join(OUT, 'xlai-demo.webm'));
