import { test, expect, type Page } from '@playwright/test';
import { boot, newGameViaUI, state, dbg } from './helpers';

/** Every visible button lies inside the viewport and the page never scrolls sideways. */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (document.documentElement.scrollWidth > W + 1) out.push(`horizontal overflow ${document.documentElement.scrollWidth} > ${W}`);
    document.querySelectorAll('button').forEach((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const style = getComputedStyle(b);
      if (style.visibility === 'hidden') return;
      // buttons inside scrollable strips (preset carousel, channel strips) may extend beyond: check the strip instead
      let p: HTMLElement | null = b.parentElement;
      let scroller = false;
      while (p) {
        const st = getComputedStyle(p);
        if (/(auto|scroll)/.test(st.overflowX + st.overflowY) && (p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight)) scroller = true;
        p = p.parentElement;
      }
      if (scroller) return;
      if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`"${b.textContent?.trim().slice(0, 24)}" at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    return out;
  });
}

test.describe('Mobile (iPhone 13, touch)', () => {
  test('menu, HUD and every panel fit the phone screen', async ({ page }) => {
    const errors = await boot(page);
    expect(await layoutProblems(page)).toEqual([]);
    await newGameViaUI(page);
    expect((await page.evaluate(() => (window as any).__pbm.G().settings.graphics))).toBe('low'); // touch devices default to Low
    expect(await layoutProblems(page)).toEqual([]);
    for (const name of [/Mixer/, /Pha chế/, /Khách/, /Nhật ký/, /Nâng cấp/]) {
      await page.getByRole('button', { name }).first().tap();
      const panel = page.locator('.panel').filter({ has: page.getByRole('button', { name: 'Đóng' }) }).first();
      await expect(panel).toBeVisible();
      const box = (await panel.boundingBox())!;
      const vp = page.viewportSize()!;
      expect(box.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${name} right`).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y, `${name} top`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${name} bottom`).toBeLessThanOrEqual(vp.height + 1);
      expect(await layoutProblems(page), `${name}`).toEqual([]);
      await page.getByRole('button', { name: 'Đóng' }).tap();
      await expect(panel).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Menu' }).tap();
    expect(await layoutProblems(page)).toEqual([]);
    await page.getByRole('button', { name: '▶ Tiếp tục chơi' }).tap();
    expect(errors).toEqual([]);
  });

  test('touch: tap the 3D door hotspot, play a night, read the report', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await boot(page);
    await newGameViaUI(page);
    await page.getByRole('button', { name: /Ẩn/ }).tap();
    const p = await dbg<{ x: number; y: number; inView: boolean }>(page, 'project', 0, 0.62, 0.1);
    expect(p.inView).toBe(true);
    await page.touchscreen.tap(p.x, p.y);
    await expect.poll(async () => (await state(page)).setup.doorOpen).toBe(1);
    await page.getByRole('button', { name: /Hiện UI/ }).tap();
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'setMinute', 300);
    await dbg(page, 'fastForward', 40, { autoplay: true });
    await expect.poll(async () => { await page.evaluate(() => (window as any).__pbm.debug.autoplayStep()); return (await state(page)).phase === 'report' || (await page.getByRole('button', { name: /Kết thúc ngày/ }).isEnabled().catch(() => false)); }, { timeout: 60_000 }).toBe(true);
    if ((await state(page)).phase === 'playing') await page.getByRole('button', { name: /Kết thúc ngày/ }).tap();
    await expect(page.getByText(/Báo cáo cuối ngày/)).toBeVisible();
    expect(await layoutProblems(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('landscape phone keeps the HUD usable', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    const errors = await boot(page);
    await newGameViaUI(page);
    expect(await layoutProblems(page)).toEqual([]);
    await page.getByRole('button', { name: /Pha chế/ }).tap();
    expect(await layoutProblems(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
