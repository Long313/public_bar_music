import { expect, type Page } from '@playwright/test';

/** Errors collected per page; every test asserts this stays empty. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  return errors;
}

/** Load the QA build and wait for the 3D scene + debug API. */
export async function boot(page: Page, path = '/') {
  const errors = trackErrors(page);
  await page.goto(path);
  await page.waitForFunction(() => !!(window as any).__pbm?.debug, null, { timeout: 30_000 });
  // loading screen gone = GLBs decoded and first frames rendered
  await expect(page.getByText('Đang lên đèn…')).toHaveCount(0, { timeout: 30_000 });
  await page.waitForFunction(() => (window as any).__pbm.debug.renderer()?.drawCalls > 0, null, { timeout: 30_000 });
  return errors;
}

export const dbg = <T = any>(page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => (window as any).__pbm.debug[f as string](...(a as unknown[])), [fn, args] as const) as Promise<T>;

export const state = (page: Page) => dbg<any>(page, 'state');

/** Start a new game through the real menu UI (slot 1, 7-day trial unless `full`). */
export async function newGameViaUI(page: Page, opts: { season?: 7 | 28; slot?: number } = {}) {
  await page.getByRole('button', { name: /New Game · Chơi mới/ }).click();
  if ((opts.season ?? 7) === 7) await page.getByRole('button', { name: 'Chơi thử · 7 ngày' }).click();
  const slotBtn = page.getByRole('button', { name: /^(Chơi mới|Ghi đè\?)$/ }).nth(opts.slot ?? 0);
  await slotBtn.click();
  await expect.poll(async () => (await state(page)).phase).toBe('playing');
  await expect(page.getByText(/Ngày 1\/(7|28)/)).toBeVisible();
}

/** Click a 3D hotspot on the canvas at the projected position of a world point. */
export async function clickWorld(page: Page, x: number, y: number, z: number) {
  const p = await dbg<{ x: number; y: number; inView: boolean }>(page, 'project', x, y, z);
  expect(p.inView, `world point ${x},${y},${z} is on screen`).toBeTruthy();
  await page.mouse.click(p.x, p.y);
}

/** Average luminance (0..255) of a screen rectangle around a world point. */
export async function luminanceAt(page: Page, x: number, y: number, z: number, r = 40) {
  const p = await dbg<{ x: number; y: number }>(page, 'project', x, y, z);
  const buf = await page.screenshot({ clip: { x: Math.max(0, p.x - r), y: Math.max(0, p.y - r), width: r * 2, height: r * 2 } });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return sum / (d.length / 4);
  }, buf.toString('base64'));
}

export async function waitGameMinutes(page: Page, minutes: number) {
  return dbg<number>(page, 'fastForward', minutes);
}

/** Hide the HUD so canvas clicks reach the 3D scene. */
export async function hideHud(page: Page) {
  await page.keyboard.press('h');
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Play out the rest of tonight with the debug bot and end it through the real closing UI. */
export async function finishNightViaUI(page: Page) {
  if ((await state(page)).minute < 300) await dbg(page, 'setMinute', 300);
  await dbg(page, 'fastForward', 40, { autoplay: true });
  const end = page.getByRole('button', { name: /Kết thúc ngày · xem báo cáo/ });
  await expect
    .poll(async () => {
      // keep the clock running fast while the last guests finish (the game forces the end at 01:25 anyway)
      await page.evaluate(() => { const P = (window as any).__pbm; P.debug.autoplayStep(); if (P.G().phase === 'playing') P.debug.setSpeed(8); });
      const s = await state(page);
      if (s.phase === 'report') return 'report';
      return (await end.count()) && (await end.isEnabled()) ? 'ready' : 'wait';
    }, { timeout: 90_000, intervals: [250], message: 'closing checklist never completed' })
    .not.toBe('wait')
    .catch(async (e) => {
      const why = await page.evaluate(() => { const P = (window as any).__pbm; return { minute: P.G().minute, list: P.GameStateManager.closingChecklist(), guests: P.debug.customers() }; });
      throw new Error(`${e.message}\n${JSON.stringify(why)}`);
    });
  await page.evaluate(() => (window as any).__pbm.debug.setSpeed(1));
  if ((await state(page)).phase === 'playing') await end.click();
  await expect(page.getByText(/Báo cáo cuối ngày · Ngày \d+/)).toBeVisible();
}
