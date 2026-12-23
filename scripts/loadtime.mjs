// Real load timing under throttling: node scripts/loadtime.mjs <url> [runs]  (slow 4G 1.6 Mbps / 150 ms RTT, CPU x4)
import { chromium } from '@playwright/test';
const url = process.argv[2] ?? 'http://localhost:8791/';
const runs = Number(process.argv[3] ?? 2);
const b = await chromium.launch({ channel: 'chrome', args: ['--headless=new', '--use-angle=metal'] });
const out = [];
for (let i = 0; i < runs; i++) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const c = await ctx.newCDPSession(p);
  await c.send('Network.enable');
  await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t0 = Date.now();
  await p.goto(url, { waitUntil: 'commit' });
  await p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 180000, polling: 100 });
  const ready = Date.now() - t0;
  const fcp = await p.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1);
  out.push({ fcp: Math.round(fcp), ready });
  await ctx.close();
}
console.log(JSON.stringify(out));
await b.close();
