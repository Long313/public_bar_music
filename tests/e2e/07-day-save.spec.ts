import { test, expect } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, finishNightViaUI } from './helpers';

test.describe('Day cycle & saves', () => {
  test('end of day report → next day resets the night and bills expenses once', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'setMinute', 40);
    await dbg(page, 'fastForward', 120, { autoplay: true });
    await finishNightViaUI(page);
    const rep = await state(page);
    expect(rep.dayHistory).toHaveLength(1);
    expect(rep.dayHistory[0].customers).toBeGreaterThan(0);
    await expect(page.getByText('Doanh thu', { exact: true })).toBeVisible();
    await expect(page.getByText(/Ngày mai: Thứ Ba — Vinyl Night/)).toBeVisible();
    await page.getByRole('button', { name: 'Ngày tiếp theo ▸' }).click();
    await expect.poll(async () => (await state(page)).day).toBe(2);
    const d2 = await state(page);
    expect(d2.phase).toBe('playing');
    expect(d2.minute).toBeLessThan(2);
    expect(d2.ledger.customers).toBe(0);
    expect(d2.setup).toMatchObject({ doorOpen: 0, neon: false, speakers: false });
    await expect(page.getByText(/Ngày 2\/7 · Thứ Ba/)).toBeVisible();
    await expect(page.getByText('Chuẩn bị · 20:00')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a save made on the report screen reopens the report (no double billing)', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await finishNightViaUI(page);
    const rep = await state(page);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__pbm?.debug);
    await page.getByRole('button', { name: /Continue · Tiếp tục/ }).click();
    await expect(page.getByText(/Báo cáo cuối ngày · Ngày 1/)).toBeVisible();
    const again = await state(page);
    expect(again.phase).toBe('report');
    expect(again.money).toBe(rep.money);
    expect(again.dayHistory).toHaveLength(1);
    await page.getByRole('button', { name: 'Ngày tiếp theo ▸' }).click();
    await expect.poll(async () => (await state(page)).day).toBe(2);
    const d2 = await state(page);
    // the only money that moved is the automatic morning restock of day 2 (listed in day 2's ledger)
    expect(d2.money).toBe(rep.money - d2.ledger.expenses);
    expect(errors).toEqual([]);
  });

  test('purchases on the report screen are carried into tomorrow’s ledger', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await finishNightViaUI(page);
    await page.getByRole('button', { name: 'Nhập hàng', exact: true }).click();
    const m0 = (await state(page)).money;
    await page.getByRole('button', { name: '+1 gói' }).first().click();
    const spent = m0 - (await state(page)).money;
    expect(spent).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Đóng' }).click();
    await expect(page.getByTestId('report-after-close')).toBeVisible();
    await page.getByRole('button', { name: 'Ngày tiếp theo ▸' }).click();
    await expect.poll(async () => (await state(page)).day).toBe(2);
    expect((await state(page)).ledger.expenses).toBeGreaterThanOrEqual(spent);
    expect(errors).toEqual([]);
  });

  test('pause menu: save to another slot, load it back, export & import JSON', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await dbg(page, 'setMoney', 3_210_000);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Lưu / tải / xuất nhập' }).click();
    const row2 = page.locator('div.rounded-xl', { hasText: 'Ô 2' }).first();
    await row2.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Đã lưu vào ô 2')).toBeVisible();
    await dbg(page, 'setMoney', 1);
    await row2.getByRole('button', { name: 'Tải' }).click();
    await expect.poll(async () => (await state(page)).money).toBe(3_210_000);
    // export
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Lưu / tải / xuất nhập' }).click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '⬇ Xuất JSON' }).click()]);
    const text = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
    const json = JSON.parse(text);
    expect(json.data.day).toBe(1);
    // import into slot 3 and load it
    await page.getByRole('button', { name: '3', exact: true }).click();
    json.data.money = 4_444_000;
    await page.locator('input[type=file]').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
    await expect(page.getByText('Đã nhập vào ô 3')).toBeVisible();
    // invalid file is rejected
    await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
    await expect(page.getByText('File không hợp lệ')).toBeVisible();
    const row3 = page.locator('div.rounded-xl', { hasText: 'Ô 3' }).first();
    await row3.getByRole('button', { name: 'Tải' }).click();
    await expect.poll(async () => (await state(page)).money).toBe(4_444_000);
    expect(errors).toEqual([]);
  });

  test('autosave every game hour', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await dbg(page, 'setMoney', 2_468_000);
    await dbg(page, 'fastForward', 65);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pbm_save_slot_0')!).data.money);
    expect(saved).toBe(2_468_000);
    expect(errors).toEqual([]);
  });
});
