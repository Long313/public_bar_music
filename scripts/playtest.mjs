/**
 * Automated playtest: launches local Chrome (puppeteer-core), plays a night at x4 speed using the
 * window.__pbm debug API, captures screenshots, console errors and FPS. Usage:
 *   npm run build:qa && npx vite preview --outDir dist-qa --port 4174 &   node scripts/playtest.mjs [url] [mode]
 *   (window.__pbm only exists in dev / QA builds, never in the production build)
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.argv[2] ?? 'http://localhost:4174/';
const MODE = process.argv[3] ?? 'full';
const OUT = 'docs/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: process.env.HEADFUL ? false : 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name); };
const ev = (fn, ...a) => page.evaluate(fn, ...a);

await page.goto(URL, { waitUntil: 'networkidle0', timeout: 120000 });
await sleep(4000);
await shot('01_main_menu');
const report = { fps: [] };
const sampleFps = async (label) => {
  await sleep(2500);
  const s = await ev(() => ({ ...window.__pbm.sim.frameStats }));
  report.fps.push({ label, ...s });
  console.log('fps', label, JSON.stringify(s));
};
await ev(() => window.__pbm.setG((s) => ({ settings: { ...s.settings, showFps: true } })));
await sampleFps('menu-high');

if (MODE === 'full' || MODE === 'night') {
  // New game slot 3 (index 2), 7-day trial
  await page.evaluate(async () => { await window.__pbm.GameStateManager.newGame(2, 7); });
  await sleep(2500);
  await shot('02_prep_1930');
  // Act 1 setup via actions
  await ev(() => { const A = window.__pbm.Actions; A.toggleDoor(); A.toggleNeon(); A.toggleFans(); A.toggleSpeakers(); window.__pbm.BarSystem.prepCoffee(); });
  await ev(() => window.__pbm.setG({ panel: 'records' }));
  await sleep(800);
  await shot('03_records');
  await ev(() => { window.__pbm.Actions.chooseRecord('vietnamese_coffee'); window.__pbm.setG({ panel: null, speed: 4 }); });
  // play until ~21:45, auto-serving orders and answering events/dialogues
  const autoplay = async (untilMin, opts = {}) => {
    for (let i = 0; i < 400; i++) {
      const st = await ev(() => { const s = window.__pbm.G(); return { m: s.minute, phase: s.phase, dlg: !!s.activeDialogue, ev: s.activeEvent?.id ?? null, orders: s.orders.length, closing: s.closing }; });
      if (st.phase !== 'playing' || st.m >= untilMin) return st;
      await ev(() => {
        const P = window.__pbm; const s = P.G();
        if (s.orders.length) P.BarSystem.quickCraftAll();
        if (s.inventory.da < 6 || s.inventory.ca_phe < 6 || s.inventory.sua < 4 || s.inventory.ly < 6) for (const k of ['da','ca_phe','sua','ly','tra','trai_cay','soda','siro']) if (s.inventory[k] < 8) P.setG((x) => x);
        if (s.activeEvent && s.activeEvent.choices?.length) P.EventSystem.choose(s.activeEvent.choices[0].id);
      });
      if (opts.talk && st.dlg === false) {
        await ev(() => { const P = window.__pbm; const c = P.sim.customers.find((x) => x.dialogueId && !x.talked && x.state === 'seated'); if (c && !P.G().activeDialogue) { import('/src/systems/DialogueSystem.ts').catch(() => null); } });
      }
      await sleep(250);
    }
  };
  await autoplay(75);
  await shot('04_2045_open');
  await sampleFps('night-high');
  await autoplay(140);
  await ev(() => window.__pbm.setG({ panel: 'mixer', focus: { kind: 'dj' } }));
  await sleep(1500);
  await shot('05_mixer_dj');
  await ev(() => window.__pbm.setG({ panel: 'bar', focus: { kind: 'bar' } }));
  await sleep(1500);
  await shot('06_bar');
  await ev(() => window.__pbm.setG({ panel: null, focus: { kind: 'overview' } }));
  // force a patrol + rain for screenshots
  await ev(() => { window.__pbm.setG({ heat: 85 }); window.__pbm.EventSystem.trigger('patrol'); });
  await sleep(1200);
  await shot('07_patrol');
  await sleep(5000);
  await ev(() => { window.__pbm.EventSystem.trigger('rain'); });
  await autoplay(200);
  await shot('08_rain');
  await autoplay(305);
  await shot('09_freq_zero');
  await autoplay(330);
  // closing: clean + shutdown + end
  await ev(() => { const P = window.__pbm; P.Actions.cleanAll(); });
  for (let i = 0; i < 60; i++) {
    const done = await ev(() => { const P = window.__pbm; P.Actions.cleanAll(); P.Actions.shutdownAll(); if (P.G().setup.doorOpen > 0.5) P.Actions.toggleDoor(); return P.GameStateManager.canEndNight() || P.G().phase !== 'playing'; });
    if (done) break;
    await sleep(500);
  }
  await ev(() => { const P = window.__pbm; if (P.G().phase === 'playing') P.GameStateManager.endNight(true); });
  await sleep(1200);
  await shot('10_day_report');
  const summary = await ev(() => { const s = window.__pbm.G(); return { day: s.day, money: s.money, rep: s.reputation, ledger: { revenue: s.ledger.revenue, tips: s.ledger.tips, customers: s.ledger.customers, served: s.ledger.served, complaints: s.ledger.complaints }, history: s.dayHistory, events: s.eventHistory.length }; });
  console.log('night summary', JSON.stringify(summary));
  report.summary = summary;
  await ev(() => window.__pbm.GameStateManager.nextDay());
  await sleep(1500);
  const saved = await ev(() => { const f = window.__pbm.SaveSystem.read(2); return f ? { day: f.data.day, money: f.data.money } : null; });
  console.log('saved slot 3', JSON.stringify(saved));
  report.saved = saved;
  await shot('11_day2_prep');
}

if (MODE === 'full' || MODE === 'perf') {
  for (const g of ['high', 'medium', 'low']) {
    await ev((g) => window.__pbm.setG((s) => ({ settings: { ...s.settings, graphics: g } })), g);
    await sampleFps(`gameplay-${g}`);
  }
  // mobile viewport
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(2000);
  await shot('12_mobile');
  await sampleFps('mobile-low');
}
report.errors = errors;
fs.writeFileSync('docs/playtest-report.json', JSON.stringify(report, null, 2));
console.log('errors:', errors.length);
errors.slice(0, 30).forEach((e) => console.log(e));
await browser.close();
