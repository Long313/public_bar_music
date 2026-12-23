import { test, expect } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, finishNightViaUI } from './helpers';

test.describe('Upgrades', () => {
  test('buying every upgrade through the UI shows it in 3D and applies its effect', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await dbg(page, 'setMoney', 0);
    await page.getByRole('button', { name: /Nâng cấp/ }).click();
    const buy = page.getByRole('button', { name: 'Mua', exact: true });
    await expect(buy.first()).toBeDisabled(); // no money → disabled, not a dead button
    await dbg(page, 'setMoney', 30_000_000);
    const n = await buy.count();
    expect(n).toBe(11);
    for (let i = 0; i < n; i++) await buy.first().click();
    await expect(page.getByText('Đã lắp')).toHaveCount(11);
    const s = await state(page);
    expect(s.upgrades).toHaveLength(11);
    expect(s.money).toBe(30_000_000 - 17_100_000);
    for (const node of ['UPGRADE_speakers', 'UPGRADE_mixer', 'UPGRADE_vinyl', 'UPGRADE_table', 'UPGRADE_espresso', 'UPGRADE_neon', 'UPGRADE_plants', 'UPGRADE_decor', 'UPGRADE_soundproof', 'UPGRADE_raincover']) {
      expect((await dbg(page, 'object', node))?.visible, node).toBe(true);
    }
    expect((await dbg(page, 'object', 'Speaker_L'))?.visible).toBe(false); // old speakers replaced
    // effects: extra seats, faster/better quick craft
    expect(await page.evaluate(() => (window as any).__pbm.CustomerSystem.seatCount())).toBe(10);
    expect(errors).toEqual([]);
  });
});

for (const [id, title] of [['tan_so_0', 'TẦN SỐ 0'], ['hoa_tan', 'HÒA TAN'], ['dong_cua', 'ĐÓNG CỬA']] as const) {
  test(`ending “${title}” is reached from the real end-of-season flow`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await boot(page);
    await newGameViaUI(page);
    expect(await dbg(page, 'stageEnding', id)).toBe(id);
    await finishNightViaUI(page);
    await expect(page.getByText('Mùa giải đã kết thúc…')).toBeVisible();
    await page.getByRole('button', { name: 'Xem kết thúc ▸' }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('ending');
    expect((await state(page)).endingId).toBe(id);
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    // Continue after a reload replays the ending (season is over)
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__pbm?.debug);
    await page.getByRole('button', { name: /Continue · Tiếp tục/ }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Bỏ qua ▸' }).click();
    await expect(page.getByText('Cảm ơn bạn đã thức cùng con phố.')).toBeAttached();
    await page.getByRole('button', { name: 'Về màn hình chính' }).click();
    await expect.poll(async () => (await state(page)).phase).toBe('menu');
    expect(errors).toEqual([]);
  });
}

test('bankruptcy: two negative days in a row closes the shop early', async ({ page }) => {
  const errors = await boot(page);
  await newGameViaUI(page, { season: 28 });
  await dbg(page, 'setMoney', -200_000);
  await finishNightViaUI(page);
  await page.getByRole('button', { name: 'Ngày tiếp theo ▸' }).click();
  await expect.poll(async () => (await state(page)).day).toBe(2);
  await finishNightViaUI(page);
  await expect(page.getByText('Mùa giải đã kết thúc…')).toBeVisible();
  await page.getByRole('button', { name: 'Xem kết thúc ▸' }).click();
  await expect.poll(async () => (await state(page)).endingId).toBe('dong_cua');
  expect(errors).toEqual([]);
});
