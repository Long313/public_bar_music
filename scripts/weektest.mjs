// Plays a whole trial week (7 nights) at x16 with a simple bot. Reports money/heat/endings + errors.
import puppeteer from 'puppeteer-core';
const URL = process.argv[2] ?? 'http://localhost:4174/';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
await page.goto(URL, { waitUntil: 'networkidle0' });
await sleep(3000);
await ev(async () => { const P = window.__pbm; await P.GameStateManager.newGame(1, 7); P.setG((s) => ({ settings: { ...s.settings, graphics: 'low' } })); });
const days = [];
for (let d = 0; d < 7; d++) {
  await ev(() => {
    const P = window.__pbm; const A = P.Actions; const s = P.G();
    const wd = (s.day - 1) % 7; const preset = ['rainy_sidewalk', 'vietnamese_coffee', 'midnight_lofi', 'broken_radio', 'underground_bass', 'friday_night', 'vietnamese_coffee'][wd];
    if (s.setup.doorOpen < 0.5) A.toggleDoor(); if (!s.setup.neon) A.toggleNeon(); if (!s.setup.fans) A.toggleFans(); if (!s.setup.speakers) A.toggleSpeakers();
    A.chooseRecord(preset); P.BarSystem.prepCoffee(); P.setG({ speed: 16 });
  });
  for (let i = 0; i < 2000; i++) {
    const st = await ev(() => {
      const P = window.__pbm; const s = P.G();
      if (s.phase !== 'playing') return { phase: s.phase };
      if (s.orders.length) P.BarSystem.quickCraftAll();
      if (s.dirtyTables.length) P.Actions.cleanAll();
      if (s.activeEvent?.choices?.length) P.EventSystem.choose(s.activeEvent.choices[0].id);
      if (s.activeDialogue) { const c = P.DialogueSystem.current(); if (c?.node.choices) P.DialogueSystem.choose(0); else P.DialogueSystem.advance(); }
      else { const c = P.sim.customers.find((x) => x.dialogueId && !x.talked && x.state === 'seated'); if (c) P.DialogueSystem.start(c.dialogueId, c.uid); }
      // late night: keep it quiet
      if (s.minute > 230 && s.mix.master.volume > 0.45) P.MixerController.setMaster({ volume: 0.42 });
      if (s.heat > 70) P.MixerController.applyPreset('silent_frequency', false);
      if (s.minute >= 330) { P.Actions.shutdownAll(); if (s.setup.doorOpen > 0.5) P.Actions.toggleDoor(); P.Actions.cleanAll(); if (P.GameStateManager.canEndNight()) P.GameStateManager.endNight(); }
      return { phase: s.phase, m: s.minute };
    });
    if (st.phase !== 'playing') break;
    await sleep(120);
  }
  const rep = await ev(() => { const s = window.__pbm.G(); const h = s.dayHistory[s.dayHistory.length - 1]; return { day: s.day, money: s.money, rep: Math.round(s.reputation), identity: Math.round(s.identityScore), ...h, dialogues: s.dialogueHistory.length, flags: s.flags.length }; });
  days.push(rep);
  console.log(JSON.stringify(rep));
  // restock & continue
  await ev(() => window.__pbm.GameStateManager.nextDay());
  await sleep(800);
}
const end = await ev(() => ({ phase: window.__pbm.G().phase, ending: window.__pbm.G().endingId }));
console.log('END', JSON.stringify(end), 'errors', errs.length, errs.slice(0, 5));
await browser.close();
