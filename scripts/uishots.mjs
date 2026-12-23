// UI screenshots of the QA build (served by `node server/index.ts --static dist-qa --port 8788`).
import { chromium, devices } from '@playwright/test';
const out = process.argv[2] ?? 'docs/screenshots/ui';
const browser = await chromium.launch({ channel: 'chrome', args: ['--headless=new', '--use-angle=metal'] });
async function shoot(name, ctxOpts, steps) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto('http://localhost:8788/');
  await page.waitForFunction(() => !!window.__pbm?.debug, null, { timeout: 30000 });
  await page.getByText('Đang lên đèn…').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}_${name}_menu.png` });
  if (steps) await steps(page, name);
  await ctx.close();
}
const play = async (page, name) => {
  await page.getByRole('button', { name: /New Game/ }).first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}_${name}_newgame.png` });
  await page.getByRole('button', { name: /^Chơi mới$/ }).first().click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}_${name}_hud.png` });
  await page.keyboard.press('m');
  await page.getByRole('button', { name: /Mixer/ }).first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}_${name}_mixer.png` });
};
await shoot('desktop', { viewport: { width: 1280, height: 800 } }, play);
await shoot('mobile', { ...devices['iPhone 13'], browserName: undefined, defaultBrowserType: undefined }, play);
await browser.close();
