// in-game close-ups of the characters (QA build on :4174)
import puppeteer from 'puppeteer-core';
const out = process.argv[2] ?? 'docs/chibi';
const fs = await import('node:fs'); fs.mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--window-size=1440,900'] });
const page = await b.newPage(); await page.setViewport({ width: 1440, height: 900 });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:4174/');
await page.waitForFunction(() => window.__pbm?.debug, { timeout: 30000 });
await new Promise((r) => setTimeout(r, 4000));
const ev = (f, ...a) => page.evaluate(f, ...a);
await ev(async () => { const P = window.__pbm; await P.GameStateManager.newGame(2, 7); P.debug.autoplayStep(); P.debug.setMinute(120); P.setG((s) => ({ settings: { ...s.settings, uiHidden: true } })); });
for (const id of ['linh', 'nam', 'bac_tu', 'an', 'minh', 'thao', 'walkin', 'walkin']) await ev((i) => window.__pbm.debug.spawn(i, { seated: true }), id);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: `${out}/overview.png` });
const uids = await ev(() => window.__pbm.debug.customers().filter((c) => c.state === 'seated').map((c) => [c.uid, c.defId]));
for (const [uid, id] of uids.slice(0, 6)) {
  await ev((u) => window.__pbm.setG({ focus: { kind: 'customer', uid: u } }), uid);
  await new Promise((r) => setTimeout(r, 2200));
  await page.screenshot({ path: `${out}/c_${id}_${uid}.png` });
}
for (const k of ['dj', 'bar']) {
  await ev((kk) => window.__pbm.setG({ focus: { kind: kk } }), k);
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: `${out}/${k}.png` });
}
await ev(() => window.__pbm.debug.spawn('walkin', { takeaway: true }));
await ev(() => window.__pbm.setG({ focus: { kind: 'street' } }));
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ path: `${out}/street.png` });
await b.close();
