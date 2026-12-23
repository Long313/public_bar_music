import { test, expect, type Page } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, luminanceAt, sleep } from './helpers';

async function openShop(page: Page) {
  await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
  await dbg(page, 'setMinute', 100);
}

test.describe('Events', () => {
  test('rain shower: banner choice, wet street, rain audio', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShop(page);
    expect(await dbg(page, 'triggerEvent', 'rain')).toBe(true);
    const banner = page.getByTestId('event-banner');
    await expect(banner).toContainText('Mưa rào bất ngờ');
    await banner.getByRole('button', { name: /Đổi sang Rainy Sidewalk/ }).click();
    await expect(banner).toHaveCount(0);
    expect((await state(page)).record).toBe('rainy_sidewalk');
    await dbg(page, 'fastForward', 20);
    const s = await state(page);
    expect(s.rain).toBeGreaterThan(0.3);
    await expect(page.getByText(/Mưa (rào|lớn|lất phất)/).first()).toBeVisible();
    const puddle = (await dbg<string[]>(page, 'names', 'Puddle_'))[0];
    expect((await dbg(page, 'object', puddle)).visible).toBe(true);
    expect(errors).toEqual([]);
  });

  test('power outage darkens the shop, acoustic choice, power returns', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShop(page);
    await dbg(page, 'setLightPreset', 2);
    await page.keyboard.press('h');
    await sleep(1500);
    const lit = await luminanceAt(page, 1.5, 1.6, -2.4, 70);
    expect(await dbg(page, 'triggerEvent', 'power')).toBe(true);
    await sleep(1200);
    const dark = await luminanceAt(page, 1.5, 1.6, -2.4, 70);
    expect(dark, `interior luminance lit=${lit.toFixed(1)} outage=${dark.toFixed(1)}`).toBeLessThan(lit * 0.75);
    await page.keyboard.press('h');
    await expect(page.locator('.chip', { hasText: '⚡ Mất điện' })).toBeVisible();
    await page.getByTestId('event-banner').getByRole('button', { name: /Chơi nhạc acoustic/ }).click();
    expect(await page.evaluate(() => (window as any).__pbm.G().acoustic)).toBe(true);
    await dbg(page, 'fastForward', 25);
    const s = await state(page);
    expect(s.outage).toBe(false);
    await expect(page.locator('.chip', { hasText: '⚡ Mất điện' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('patrol: 5 s countdown, turning it down passes the check', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShop(page);
    await dbg(page, 'setMinute', 200);
    expect(await dbg(page, 'triggerEvent', 'patrol')).toBe(true);
    const banner = page.getByTestId('event-banner');
    await expect(banner).toContainText('Xe tuần tra!');
    await expect(banner.locator('.lcd')).toHaveText(/[1-5]/);
    // flashing red/blue lights sweep in
    await expect.poll(async () => Math.max(...(await dbg<any[]>(page, 'lights')).filter((l) => l.color === 'ff2a2a' || l.color === '2a5bff').map((l) => l.intensity))).toBeGreaterThan(10);
    const heat0 = (await state(page)).heat;
    await banner.getByRole('button', { name: /Giảm âm lượng & tắt bass/ }).click();
    await expect(banner).toContainText('Đã xử lý');
    await expect(banner).toHaveCount(0, { timeout: 10_000 });
    const s = await state(page);
    expect(s.patrol).toBe(0);
    expect(s.heat).toBeLessThan(heat0);
    expect(s.closing).toBe(false);
    expect(errors).toEqual([]);
  });

  test('ignoring the patrol at full volume is punished', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShop(page);
    await page.evaluate(() => { const P = (window as any).__pbm; P.MixerController.applyPreset('friday_night', false); P.MixerController.setMaster({ volume: 1, bass: 10 }); });
    await sleep(500);
    await dbg(page, 'triggerEvent', 'patrol');
    const heat0 = (await state(page)).heat;
    await expect(page.getByTestId('event-banner')).toHaveCount(0, { timeout: 10_000 });
    const s = await state(page);
    expect(s.heat).toBeGreaterThan(heat0);
    expect(errors).toEqual([]);
  });

  test('every event can be triggered and every first choice button resolves it', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShop(page);
    const ids = await dbg<string[]>(page, 'events');
    expect(ids.length).toBe(15);
    const results: Record<string, string> = {};
    for (const id of ids) {
      if (id === 'dj_late') {
        await dbg(page, 'setWeekday', 4); // Friday: guest DJ night
        await openShop(page);
      }
      await dbg(page, 'setMinute', id === 'dj_late' ? 40 : id === 'stuck_rain' ? 240 : 150);
      const ok = await dbg(page, 'triggerEvent', id);
      if (!ok) {
        results[id] = 'không kích hoạt được';
        continue;
      }
      const banner = page.getByTestId('event-banner');
      await expect(banner).toBeVisible();
      const buttons = banner.getByRole('button');
      const n = await buttons.count();
      expect(n, `${id} has choices`).toBeGreaterThan(0);
      await buttons.first().click();
      await expect(banner).toHaveCount(0, { timeout: 10_000 });
      results[id] = 'ok';
      if ((await state(page)).closing) {
        // some choices close the shop (power → close): start a fresh night for the next event
        await page.evaluate(() => (window as any).__pbm.GameStateManager.startNight());
        await openShop(page);
      }
      if ((await state(page)).outage) await dbg(page, 'fastForward', 25);
    }
    expect(Object.entries(results).filter(([, v]) => v !== 'ok')).toEqual([]);
    expect(errors).toEqual([]);
  });
});
