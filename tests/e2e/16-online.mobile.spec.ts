import { test, expect } from '@playwright/test';
import { trackErrors } from './helpers';

test('online lounge fits a phone screen and works with touch', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('http://localhost:8788/');
  await page.waitForFunction(() => !!(window as any).__pbm?.debug, null, { timeout: 30_000 });
  await expect(page.getByText('Đang lên đèn…')).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole('button', { name: '🌐 Online · Lounge' }).tap();
  await page.getByTestId('lounge-name').fill('Điện thoại');
  await page.getByRole('button', { name: /Tạo phòng mới/ }).tap();
  await expect.poll(() => page.evaluate(() => (window as any).__pbm.G().phase)).toBe('online');
  const check = () => page.evaluate(() => {
    const W = innerWidth, H = innerHeight, out: string[] = [];
    if (document.documentElement.scrollWidth > W + 1) out.push('horizontal overflow');
    document.querySelectorAll('button, input').forEach((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width) return;
      // controls inside a scrolling strip (mixer channels, record carousel) may sit outside the viewport
      for (let p = b.parentElement; p; p = p.parentElement) {
        const st = getComputedStyle(p);
        if (/(auto|scroll)/.test(st.overflowX + st.overflowY) && (p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight)) return;
      }
      if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`${(b as HTMLElement).innerText || (b as HTMLInputElement).placeholder} ${Math.round(r.left)},${Math.round(r.top)}`);
    });
    return out;
  });
  expect(await check()).toEqual([]);
  for (const name of ['🎵 Order nhạc', '🥤 Gọi đồ', '🎚️ Mixer']) {
    await page.getByRole('button', { name }).tap();
    await page.waitForTimeout(300);
    expect(await check(), name).toEqual([]);
  }
  await page.getByRole('button', { name: '🥤 Gọi đồ' }).tap();
  await page.getByRole('button', { name: 'Bạc xỉu' }).tap();
  await expect.poll(() => page.evaluate(() => (window as any).__pbm.L().snapshot.orders.length)).toBe(1);
  await page.screenshot({ path: 'docs/screenshots/online_mobile.png' });
  expect(errors).toEqual([]);
});
