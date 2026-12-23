import { test, expect } from '@playwright/test';
import { boot, newGameViaUI, state, dbg } from './helpers';

test.describe('Main menu', () => {
  test('New Game starts day 1 at 19:30 with a fresh economy', async ({ page }) => {
    const errors = await boot(page);
    await expect(page.getByText('Public Bar Music').first()).toBeVisible();
    // no save yet: Continue must not be offered
    await expect(page.getByRole('button', { name: /Continue · Tiếp tục/ })).toHaveCount(0);
    await newGameViaUI(page);
    const s = await state(page);
    expect(s.day).toBe(1);
    expect(s.minute).toBeLessThan(2);
    expect(s.money).toBeGreaterThan(4_000_000); // 5,000,000 minus automatic morning restock
    await expect(page.getByText('19:30', { exact: true })).toBeVisible();
    await expect(page.getByText('Chuẩn bị · 20:00')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Continue resumes the last slot after a page reload', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await dbg(page, 'setMoney', 7_654_000);
    await dbg(page, 'setMinute', 95);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: /Lưu nhanh/ }).click();
    await expect(page.getByText('Đã lưu vào ô 1')).toBeVisible();
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__pbm?.debug);
    await page.getByRole('button', { name: /Continue · Tiếp tục/ }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('playing');
    const s = await state(page);
    expect(s.money).toBe(7_654_000);
    expect(Math.floor(s.minute)).toBeGreaterThanOrEqual(95);
    expect(errors).toEqual([]);
  });

  test('Load game lists slots, loads and deletes', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page, { slot: 1 });
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Về màn hình chính' }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('menu');
    await page.getByRole('button', { name: 'Tải game' }).click();
    await expect(page.getByText('Ô lưu 2')).toBeVisible();
    await expect(page.getByText(/Ngày 1\/7/)).toBeVisible();
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).and(page.locator(':enabled')).click();
    await expect.poll(async () => (await state(page)).phase).toBe('playing');
    expect((await state(page)).slot).toBe(1);
    // delete from the load screen
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Về màn hình chính' }).click();
    await page.getByRole('button', { name: 'Tải game' }).click();
    await page.getByRole('button', { name: 'Xóa' }).click();
    await expect(page.getByText('Trống')).toHaveCount(3);
    expect(errors).toEqual([]);
  });

  test('Settings change graphics, volume and persist', async ({ page }) => {
    const errors = await boot(page);
    await page.getByRole('button', { name: 'Cài đặt' }).click();
    await page.getByRole('button', { name: 'Trung bình' }).click();
    await page.getByLabel('Hiện FPS / draw calls').check();
    await expect(page.getByText(/FPS · \d+ draw/)).toBeVisible();
    const vol = page.locator('input[type=range]').first();
    await vol.fill('0.3');
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__pbm?.debug);
    const st = await page.evaluate(() => (window as any).__pbm.G().settings);
    expect(st.graphics).toBe('medium');
    expect(st.showFps).toBe(true);
    expect(st.masterVolume).toBeCloseTo(0.3, 2);
    expect(errors).toEqual([]);
  });

  test('Credits and Free Mix open and return to the menu', async ({ page }) => {
    const errors = await boot(page);
    await page.getByRole('button', { name: 'Credits' }).click();
    await expect(page.getByText('Cảm ơn bạn đã thức cùng con phố.')).toBeAttached();
    await page.getByRole('button', { name: 'Về màn hình chính' }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('menu');
    await page.getByRole('button', { name: /Free Mix/ }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('freemix');
    await expect(page.getByText('Mixer · 8 kênh')).toBeVisible();
    await page.getByRole('button', { name: '← Menu' }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('menu');
    expect(errors).toEqual([]);
  });
});
