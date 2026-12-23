// Focused screenshots of camera views (DJ / bar / dialogue / Friday guest DJ). Usage: node scripts/views.mjs [url]
import puppeteer from 'puppeteer-core';
const URL = process.argv[2] ?? 'http://localhost:4174/';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal'], defaultViewport: { width: 1440, height: 900 } });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
await page.goto(URL, { waitUntil: 'networkidle0' });
await sleep(3000);
await ev(async () => { await window.__pbm.GameStateManager.newGame(2, 7); const A = window.__pbm.Actions; A.toggleDoor(); A.toggleNeon(); A.toggleFans(); A.toggleSpeakers(); A.chooseRecord('midnight_lofi'); A.toggleDisco(); window.__pbm.setG({ speed: 4 }); });
for (let i = 0; i < 120; i++) {
  const m = await ev(() => { const P = window.__pbm; const s = P.G(); if (s.orders.length) P.BarSystem.quickCraftAll(); if (s.activeEvent?.choices?.length) P.EventSystem.choose(s.activeEvent.choices[0].id); return s.minute; });
  if (m > 100) break;
  await sleep(250);
}
await ev(() => window.__pbm.setG({ speed: 1, focus: { kind: 'dj' }, panel: null }));
await sleep(2500);
await page.screenshot({ path: 'docs/screenshots/view_dj.png' });
await ev(() => window.__pbm.setG({ panel: 'mixer', focus: { kind: 'dj' } }));
await sleep(2500);
await page.screenshot({ path: 'docs/screenshots/view_mixer.png' });
await ev(() => window.__pbm.setG({ panel: 'bar', focus: { kind: 'bar' } }));
await sleep(2500);
await page.screenshot({ path: 'docs/screenshots/view_bar.png' });
const started = await ev(async () => {
  const P = window.__pbm; P.setG({ panel: null });
  const DialogueSystem = P.DialogueSystem;
  P.GameStateManager.seatInstantly('linh', 0);
  const c = P.sim.customers.find((x) => x.defId === 'linh');
  if (!c) return 'no seated';
  // use first dialogue of a seated regular or a walk-in line
  const id = DialogueSystem.findFor('linh');
  if (!id) return 'no dialogue';
  DialogueSystem.start(id, c.uid);
  return id;
});
console.log('dialogue', started);
await sleep(2500);
await page.screenshot({ path: 'docs/screenshots/view_dialogue.png' });
console.log('errors', errs);
await browser.close();
