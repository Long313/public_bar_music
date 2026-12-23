// Renders PWA icons from public/icons/vinyl.svg and the 1200x630 social image (og-image.jpg) from the live menu scene.
// Needs the QA build served on :8788 (node server/index.ts --static dist-qa --port 8788).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const svg = fs.readFileSync('public/icons/vinyl.svg', 'utf8');
const browser = await chromium.launch({ channel: 'chrome', args: ['--headless=new', '--use-angle=metal'] });
const page = await browser.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 0.18], ['apple-touch-icon.png', 180, 0.1]]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  await page.setContent(`<body style="margin:0;background:${pad ? '#101418' : 'transparent'};display:grid;place-items:center;height:100vh">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</body>`);
  await page.screenshot({ path: `public/icons/${name}`, omitBackground: !pad });
}
await page.setViewportSize({ width: 1200, height: 630 });
await page.goto('http://localhost:8788/');
await page.waitForFunction(() => !document.getElementById('boot') && !!window.__pbm?.debug, null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  document.querySelectorAll('.panel').forEach((e) => e.remove());
  [...document.querySelectorAll('button, div')].filter((e) => /^DEBUG/.test(e.textContent ?? '') && e.childElementCount === 0).forEach((e) => e.remove());
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'public/og-image.jpg', type: 'jpeg', quality: 86 });
await browser.close();
