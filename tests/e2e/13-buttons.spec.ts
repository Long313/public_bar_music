import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { boot, newGameViaUI, dbg, sleep } from './helpers';

/** Fingerprint of everything a button could legitimately change: game state + visible UI text + form values. */
async function fingerprint(page: Page) {
  return page.evaluate(() => {
    const s = (window as any).__pbm.G();
    const pick = { phase: s.phase, panel: s.panel, focus: s.focus, setup: s.setup, mix: s.mix, money: s.money, inventory: s.inventory, upgrades: s.upgrades, settings: s.settings, paused: s.paused, speed: s.speed, orders: s.orders.length, ev: s.activeEvent?.id ?? null, dirty: s.dirtyTables, toasts: s.toasts.length, slot: s.slot, energy: s.energy };
    const ui = document.body.innerText;
    const inputs = [...document.querySelectorAll('input')].map((i) => (i as HTMLInputElement).value + (i as HTMLInputElement).checked).join();
    const cls = [...document.querySelectorAll('button')].map((b) => b.className).join('|');
    return JSON.stringify(pick) + ui + inputs + cls;
  });
}

interface Result { screen: string; button: string; outcome: 'ok' | 'disabled' | 'already selected' | 'NO EFFECT' }

async function crawl(page: Page, screen: string, open: () => Promise<void>, scope: string, skip: RegExp[] = []) {
  const out: Result[] = [];
  await open();
  const n = await page.locator(scope).locator('button').count();
  if (!n) {
    await page.screenshot({ path: `test-results/crawl-empty-${screen}.png` });
    out.push({ screen, button: '(no buttons found — screen did not open)', outcome: 'NO EFFECT' });
  }
  for (let i = 0; i < n; i++) {
    await open();
    const btns = page.locator(scope).locator('button');
    if (i >= (await btns.count())) break;
    const b = btns.nth(i);
    const label = ((await b.getAttribute('aria-label')) ?? (await b.innerText()).trim()).replace(/\s+/g, ' ').slice(0, 40) || `#${i}`;
    if (skip.some((r) => r.test(label))) continue;
    if (!(await b.isVisible())) continue;
    if (await b.isDisabled()) {
      out.push({ screen, button: label, outcome: 'disabled' });
      continue;
    }
    // radio-style options (style pattern, step tabs, selected ticket) are allowed to be no-ops when already active
    const selected = await b.evaluate((el) => /bg-neon(?!\/)|border-neon\/(6|7)0/.test(el.className + ' ' + (el.parentElement?.className ?? '')));
    const before = await fingerprint(page);
    await b.click({ timeout: 3000 }).catch(() => undefined);
    await sleep(600);
    const after = await fingerprint(page);
    out.push({ screen, button: label, outcome: before !== after ? 'ok' : selected ? 'already selected' : 'NO EFFECT' });
  }
  return out;
}

test('no dead buttons: every enabled button in every screen does something', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await boot(page);
  const results: Result[] = [];
  const panel = (id: string) => async () => {
    if ((await page.evaluate(() => (window as any).__pbm.G().phase)) !== 'playing') return;
    await page.evaluate((p) => (window as any).__pbm.setG((st: any) => ({ panel: p, paused: false, settings: { ...st.settings, uiHidden: false } })), id);
    await sleep(150);
  };
  // main menu root (destructive / navigating entries are covered by 01-menu.spec)
  results.push(...(await crawl(page, 'Menu', async () => {}, '.panel', [/Free Mix|Online|Credits|New Game|Tải game|Cài đặt/])));
  await newGameViaUI(page);
  await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
  await dbg(page, 'setMinute', 120);
  for (let i = 0; i < 3; i++) await dbg(page, 'spawn', 'walkin', { seated: true });
  await dbg(page, 'offerDialogue', 'linh');
  await dbg(page, 'setMoney', 50_000_000);
  await sleep(1500);
  await dbg(page, 'setSpeed', 0);
  results.push(...(await crawl(page, 'Mixer', panel('mixer'), '.panel:has(h2:has-text("Mixer · 8 kênh"))', [/^Đóng$/])));
  results.push(...(await crawl(page, 'Pha chế', panel('bar'), '.panel:has(h2:has-text("Quầy pha chế"))', [/^Đóng$/, /Pha nhanh tất cả/])));
  results.push(...(await crawl(page, 'Khách', panel('customers'), '.panel:has(h2:has-text("Khách hàng ·"))', [/^Đóng$/, /Trò chuyện/])));
  results.push(...(await crawl(page, 'Nhật ký', panel('journal'), '.panel:has(h2:has-text("Nhật ký"))', [/^Đóng$/])));
  results.push(...(await crawl(page, 'Nâng cấp', panel('upgrades'), '.panel:has(h2:has-text("Nâng cấp quán"))', [/^Đóng$/])));
  results.push(...(await crawl(page, 'Nhập hàng', panel('stock'), '.panel:has(h2:has-text("Nhập hàng"))', [/^Đóng$/])));
  results.push(...(await crawl(page, 'Thùng đĩa', panel('records'), '.panel:has(h2:has-text("Thùng đĩa nhạc"))', [/^Đóng$/])));
  results.push(...(await crawl(page, 'Tạm dừng', panel('pause'), '.panel:has(h2:has-text("Tạm dừng"))', [/Về màn hình chính|Chơi lại từ đầu|Đóng/])));
  // HUD bars (panel toggles, speed, checklist)
  await page.evaluate(() => (window as any).__pbm.setG({ panel: null }));
  await dbg(page, 'setMinute', 20);
  results.push(...(await crawl(page, 'HUD', async () => { await page.evaluate(() => (window as any).__pbm.setG((st: any) => ({ panel: null, paused: false, settings: { ...st.settings, uiHidden: false } }))); await sleep(100); }, 'div.panel.grain:not(:has(h2))', [/Ẩn|☰/])));
  // closing checklist
  await dbg(page, 'setMinute', 320);
  await sleep(800);
  results.push(...(await crawl(page, 'Đóng cửa', async () => { await page.evaluate(() => (window as any).__pbm.setG((st: any) => ({ panel: null, settings: { ...st.settings, uiHidden: false } }))); await sleep(150); }, '.panel:has(.panel-title:text-is("Đóng cửa"))', [/Kết thúc ngày/])));
  fs.mkdirSync('docs/qa', { recursive: true });
  fs.writeFileSync('docs/qa/buttons.json', JSON.stringify(results, null, 2));
  const dead = results.filter((r) => r.outcome === 'NO EFFECT');
  console.log(`BUTTONS checked=${results.length} disabled=${results.filter((r) => r.outcome === 'disabled').length} dead=${dead.length}`);
  expect(dead).toEqual([]);
  expect(errors).toEqual([]);
});
