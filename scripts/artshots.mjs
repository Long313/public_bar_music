// Art-pass screenshots + per-preset perf sampling. Usage: node scripts/artshots.mjs <round> [url]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const ROUND = process.argv[2] ?? 'g1';
const URL = process.argv[3] ?? 'http://localhost:4174/';
const OUT = 'docs/artpass';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${ROUND}_${name}.png` }); console.log('shot', name); };
await page.goto(URL, { waitUntil: 'networkidle0' });
await sleep(3000);
await ev(async () => { await window.__pbm.GameStateManager.newGame(2, 7); const A = window.__pbm.Actions; A.toggleDoor(); A.toggleNeon(); A.toggleFans(); A.toggleSpeakers(); A.chooseRecord('midnight_lofi'); A.toggleDisco(); window.__pbm.setG({ speed: 4 }); });
for (let i = 0; i < 160; i++) {
  const m = await ev(() => { const P = window.__pbm; const s = P.G(); if (s.orders.length) P.BarSystem.quickCraftAll(); if (s.activeEvent?.choices?.length) P.EventSystem.choose(s.activeEvent.choices[0].id); return s.minute; });
  if (m > 130) break;
  await sleep(250);
}
const set = (patch) => ev((p) => { const P = window.__pbm; const s = P.G(); P.setG({ ...p, settings: { ...s.settings, ...(p.settings ?? {}) } }); }, patch);
await set({ speed: 1, focus: { kind: 'overview' }, panel: null, weather: { rain: 0, target: 0, label: 'Trời quang' } });
await sleep(3000);
await shot('overview_dry');
await set({ settings: { uiHidden: true } });
await sleep(1200);
await shot('poster_dry');
await set({ weather: { rain: 0.85, target: 0.85, label: 'Mưa' } });
await sleep(3500);
await shot('poster_rain');
await set({ settings: { uiHidden: false } });
await sleep(800);
await shot('overview_rain');
await set({ weather: { rain: 0, target: 0, label: 'Trời quang' }, heat: 80 });
await sleep(3500);
await set({ settings: { uiHidden: true } });
await shot('heat80_windows');
await set({ heat: 20, focus: { kind: 'dj' } });
await sleep(2500);
await shot('dj');
await set({ focus: { kind: 'bar' } });
await sleep(2500);
await shot('bar');
await set({ focus: { kind: 'street' } });
await sleep(2500);
await shot('street');
await set({ focus: { kind: 'overview' }, settings: { uiHidden: false } });
// perf: sample each preset for ~4 s
const perf = {};
for (const g of ['high', 'medium', 'low']) {
  await set({ settings: { graphics: g } });
  await sleep(2500);
  const samples = [];
  for (let i = 0; i < 8; i++) { samples.push(await ev(() => ({ ...window.__pbm.sim.frameStats }))); await sleep(500); }
  const avg = (k) => Math.round(samples.reduce((a, b) => a + b[k], 0) / samples.length);
  perf[g] = { fps: avg('fps'), minFps: Math.min(...samples.map((x) => x.fps)), drawCalls: avg('drawCalls'), triangles: avg('triangles') };
}
await set({ settings: { graphics: 'high' } });
console.log('PERF', JSON.stringify(perf));
console.log('ERRORS', errs.length, errs.slice(0, 5));
fs.writeFileSync(`${OUT}/${ROUND}_perf.json`, JSON.stringify({ perf, errors: errs }, null, 2));
await browser.close();
