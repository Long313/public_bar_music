import { test, expect } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, sleep } from './helpers';

test('keyboard shortcuts advertised in Settings all work', async ({ page }) => {
  const errors = await boot(page);
  await newGameViaUI(page);
  const kb = async (k: string) => { await page.keyboard.press(k); await sleep(150); };
  await kb('Space');
  expect((await state(page)).paused).toBe(true);
  await kb('Space');
  expect((await state(page)).paused).toBe(false);
  await kb('4');
  expect((await state(page)).speed).toBe(4);
  await kb('2');
  expect((await state(page)).speed).toBe(2);
  await kb('1');
  expect((await state(page)).speed).toBe(1);
  for (const [k, p] of [['m', 'mixer'], ['b', 'bar'], ['c', 'customers'], ['j', 'journal'], ['u', 'upgrades']] as const) {
    await kb(k);
    expect((await state(page)).panel, k).toBe(p);
    await kb('Escape');
    expect((await state(page)).panel).toBeNull();
  }
  await kb('h');
  await expect(page.getByRole('button', { name: /Hiện UI/ })).toBeVisible();
  await kb('h');
  await expect(page.getByRole('button', { name: /Mixer/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('debug panel (F9): time, weekday, spawn, events, animation, money, lighting, endings', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await boot(page);
  await newGameViaUI(page);
  await page.keyboard.press('F9');
  const P = page.getByTestId('debug-panel');
  await expect(P).toBeVisible();
  // time
  await P.getByRole('button', { name: 'x16' }).click();
  expect((await state(page)).speed).toBe(16);
  await P.getByRole('button', { name: '21:30' }).first().click();
  expect(Math.floor((await state(page)).minute)).toBeGreaterThanOrEqual(120);
  await P.getByRole('button', { name: 'x1', exact: true }).click();
  // weekday
  await P.getByRole('button', { name: 'T6', exact: true }).click();
  expect((await state(page)).weekday).toBe(4);
  await expect(page.getByText(/Thứ Sáu/).first()).toBeVisible();
  await P.getByRole('button', { name: '21:30' }).first().click();
  // spawn a regular, seated
  await P.locator('select').first().selectOption('nam');
  await P.getByRole('button', { name: 'Ngồi ngay' }).click();
  expect((await dbg<any[]>(page, 'customers')).some((c) => c.defId === 'nam' && c.state === 'seated')).toBe(true);
  await P.getByRole('button', { name: 'Xe mang đi' }).click();
  expect((await dbg<any[]>(page, 'customers')).some((c) => c.state === 'takeaway')).toBe(true);
  // events
  await P.getByTestId('dbg-ev-rain').click();
  await expect(page.getByTestId('event-banner')).toContainText('Mưa rào');
  await page.getByTestId('event-banner').getByRole('button').first().click();
  // animation viewer
  await P.locator('select').nth(1).selectOption('Dance');
  await P.getByRole('button', { name: 'Long', exact: true }).click();
  await expect.poll(async () => (await dbg(page, 'anim', 'long'))?.clip).toBe('Dance');
  await P.getByRole('button', { name: 'Khách test' }).click();
  await P.getByRole('button', { name: 'Trả lại' }).click();
  await expect.poll(async () => (await dbg(page, 'anim', 'long'))?.clip).not.toBe('Dance');
  // money
  const m0 = (await state(page)).money;
  await P.getByRole('button', { name: '+1000k' }).click();
  expect((await state(page)).money).toBe(m0 + 1_000_000);
  // lighting preset lock
  await P.getByRole('button', { name: '00:30' }).last().click();
  await page.screenshot({ path: 'docs/qa/debug-panel.png' });
  await P.getByRole('button', { name: 'Theo giờ' }).click();
  // ending preview
  await P.getByRole('button', { name: '▶ Tần Số 0' }).click();
  await expect.poll(async () => (await state(page)).endingId).toBe('tan_so_0');
  await expect(page.getByText('TẦN SỐ 0', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
