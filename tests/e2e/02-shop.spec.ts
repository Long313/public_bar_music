import { test, expect } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, clickWorld, luminanceAt, hideHud, sleep } from './helpers';

test.describe('Opening & closing the shop', () => {
  test('setup checklist buttons open the shop', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    for (const label of ['Mở cửa kính', 'Bật đèn neon', 'Bật quạt', 'Bật loa', 'Pha sẵn cà phê']) {
      await page.getByRole('button', { name: label }).click();
    }
    await page.getByRole('button', { name: 'Chọn đĩa nhạc' }).click();
    await expect(page.getByText('Thùng đĩa nhạc')).toBeVisible();
    await page.getByRole('button', { name: /Midnight Lo-fi/ }).click();
    await expect(page.getByText('Sẵn sàng đón khách!')).toBeVisible();
    const s = await state(page);
    expect(s.setup).toMatchObject({ doorOpen: 1, neon: true, fans: true, speakers: true, record: 'midnight_lofi' });
    expect(s.setup.coffeePrepped).toBeGreaterThan(0);
    // 20:00 milestone opens the doors to customers
    await dbg(page, 'setMinute', 29);
    await expect(page.getByText('20:00 — Quán chính thức mở cửa!').first()).toBeVisible({ timeout: 20_000 });
    expect(errors).toEqual([]);
  });

  test('3D hotspots toggle door, neon, fans and speakers (clicks on the canvas)', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await dbg(page, 'setLightPreset', 2);
    await hideHud(page);
    // the menu backdrop leaves the door open; wait until the new night's closed door has settled
    const doorX = async () => (await dbg(page, 'object', 'Door_Slide_L')).position[0] as number;
    await expect.poll(async () => { const a = await doorX(); await sleep(150); return Math.abs((await doorX()) - a); }).toBeLessThan(0.002);
    const door0 = await doorX();
    await clickWorld(page, 0, 0.62, 0.1); // glass door
    await expect.poll(async () => (await state(page)).setup.doorOpen).toBe(1);
    await expect.poll(async () => (await dbg(page, 'object', 'Door_Slide_L')).position[0]).toBeLessThan(door0 - 1.2);
    await clickWorld(page, 0.5, 3.9, 0.1); // neon sign
    await expect.poll(async () => (await state(page)).setup.neon).toBe(true);
    await clickWorld(page, -3.3, 0.85, 0.7); // left speaker
    await expect.poll(async () => (await state(page)).setup.speakers).toBe(true);
    await clickWorld(page, -4.55, 0.85, 2.2); // left fan
    await expect.poll(async () => (await state(page)).setup.fans).toBe(true);
    // click again: everything toggles back off
    await clickWorld(page, -4.55, 0.85, 2.2);
    await clickWorld(page, -3.3, 0.85, 0.7);
    await clickWorld(page, 0.5, 3.9, 0.1);
    await clickWorld(page, 0, 0.62, 0.1);
    await expect.poll(async () => (await state(page)).setup).toMatchObject({ doorOpen: 0, neon: false, fans: false, speakers: false });
    expect(errors).toEqual([]);
  });

  test('neon on/off visibly changes the sign brightness', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await dbg(page, 'setLightPreset', 2);
    await hideHud(page);
    await sleep(800);
    const off = await luminanceAt(page, 0.5, 3.9, 0.1, 60);
    await page.evaluate(() => (window as any).__pbm.Actions.toggleNeon());
    await sleep(1200);
    const on = await luminanceAt(page, 0.5, 3.9, 0.1, 60);
    expect(on, `sign luminance off=${off.toFixed(1)} on=${on.toFixed(1)}`).toBeGreaterThan(off * 1.4);
    // the neon point light really switches
    const lights = await dbg<any[]>(page, 'lights');
    const neon = lights.find((l) => l.type === 'PointLight' && l.pos[0] === 0.9 && l.pos[1] === 3.3);
    expect(neon.intensity).toBeGreaterThan(3);
    await page.evaluate(() => (window as any).__pbm.Actions.toggleNeon());
    await sleep(1200);
    const off2 = await luminanceAt(page, 0.5, 3.9, 0.1, 60);
    expect(off2).toBeLessThan(on * 0.8);
    expect(errors).toEqual([]);
  });

  test('fans spin when on and spin down when off', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    const rot = async () => (await dbg(page, 'object', 'Fan_L_Blades')).rotation[2] as number;
    const spinOver = async (ms: number) => {
      const a = await rot();
      await sleep(ms);
      return Math.abs((await rot()) - a);
    };
    await page.getByRole('button', { name: 'Bật quạt' }).click();
    await sleep(2500); // spin-up
    expect(await spinOver(1000)).toBeGreaterThan(5);
    await page.evaluate(() => (window as any).__pbm.Actions.toggleFans());
    await sleep(9000); // inertia
    expect(await spinOver(1000)).toBeLessThan(2);
    expect(errors).toEqual([]);
  });

  test('closing: checklist, shutdown and end of night', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'spawn', 'walkin', { seated: true });
    await dbg(page, 'setMinute', 326);
    await expect(page.getByText('Đóng cửa', { exact: true })).toBeVisible();
    const endBtn = page.getByRole('button', { name: /Kết thúc ngày · xem báo cáo/ });
    await expect(endBtn).toBeDisabled();
    await expect.poll(async () => (await state(page)).closing, { timeout: 30_000 }).toBe(true);
    await page.getByRole('button', { name: 'Tắt hết' }).click();
    // guests leave on their own after 01:00 and leave their cups behind
    await expect.poll(async () => (await state(page)).guests, { timeout: 40_000 }).toBe(0);
    await page.getByRole('button', { name: 'Dọn bàn' }).click();
    await expect.poll(async () => (await state(page)).dirty, { timeout: 30_000 }).toBe(0);
    await expect(endBtn).toBeEnabled();
    const before = await state(page);
    await endBtn.click();
    await expect(page.getByText(/Báo cáo cuối ngày · Ngày 1/)).toBeVisible();
    const after = await state(page);
    expect(after.phase).toBe('report');
    expect(after.money).toBe(before.money - (after.ledger.expenses - before.ledger.expenses));
    expect(after.dayHistory).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});
