import { test, expect, type Page } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, sleep } from './helpers';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function seatedCustomerWithOrder(page: Page, defId = 'walkin') {
  await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
  await dbg(page, 'setMinute', 60);
  const uid = await dbg<number>(page, 'spawn', defId, { seated: true });
  await expect.poll(async () => (await dbg<any[]>(page, 'customers')).find((c) => c.uid === uid)?.order, { timeout: 20_000 }).toBeTruthy();
  return uid;
}

test.describe('Bar', () => {
  test('hand-crafting a drink through all 8 steps serves the guest and earns money', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    const uid = await seatedCustomerWithOrder(page);
    const cust = (await dbg<any[]>(page, 'customers')).find((c) => c.uid === uid);
    const r = await page.evaluate((id) => (window as any).__pbm.data.RECIPE_MAP[id], cust.order);
    const data = await page.evaluate(() => (window as any).__pbm.data);
    const before = await state(page);
    await dbg(page, 'setSpeed', 0); // freeze patience while we work
    await page.getByRole('button', { name: /Pha chế/ }).click();
    await expect(page.getByText('Quầy pha chế')).toBeVisible();
    await expect(page.getByText(`cho ${cust.name ?? ''}`.trim()).first()).toBeVisible();
    // 1. glass (auto-advances)
    await page.getByRole('button', { name: data.GLASSES.find((g: any) => g.id === r.glass).name, exact: true }).click();
    // 2. ingredients
    for (const ing of r.ingredients) {
      const name = data.INGREDIENTS.find((i: any) => i.id === ing).name;
      await page.locator('button').filter({ hasText: new RegExp(`^${esc(name)}\\d+$`) }).click();
    }
    await page.getByRole('button', { name: 'Tiếp →' }).click();
    // 3. ice
    await page.getByRole('button', { name: r.ice === 0 ? 'Không đá' : '🧊'.repeat(r.ice), exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp →' }).click();
    // 4. sugar
    const sugar = Math.round((r.sugar[0] + r.sugar[1]) / 2 / 5) * 5;
    await page.locator('input[type=range]').fill(String(sugar));
    await expect(page.getByText(`Đường: ${sugar}%`)).toBeVisible();
    await page.getByRole('button', { name: 'Tiếp →' }).click();
    // 5. hold to pour into the green zone
    const pour = page.getByRole('button', { name: 'Giữ để rót' });
    const b = (await pour.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await sleep(1450);
    await page.mouse.up();
    await page.getByRole('button', { name: 'Tiếp →' }).click();
    // 6. stir / shake
    if (r.mix === 'none') await page.getByRole('button', { name: 'Để nguyên' }).click();
    else for (let i = 0; i < 5; i++) await page.getByRole('button', { name: new RegExp(r.mix === 'shake' ? '^🍸 Lắc' : '^🥄 Khuấy') }).click();
    await page.getByRole('button', { name: 'Tiếp →' }).click();
    // 7. garnish
    await page.getByRole('button', { name: data.GARNISHES.find((g: any) => g.id === r.garnish).name, exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp →' }).click();
    // 8. serve
    await page.getByRole('button', { name: '🍹 Phục vụ' }).click();
    await expect(page.getByText('★').first()).toBeVisible();
    const after = await state(page);
    expect(after.ledger.served).toBe(before.ledger.served + 1);
    expect(after.money).toBeGreaterThanOrEqual(before.money + r.price);
    expect(after.ledger.revenue).toBe(before.ledger.revenue + r.price);
    const c2 = (await dbg<any[]>(page, 'customers')).find((c) => c.uid === uid);
    expect(c2.waiting).toBe(false);
    expect(c2.sat).toBeGreaterThan(55); // a correct, well made drink pleases the guest
    expect(errors).toEqual([]);
  });

  test('quick craft, out-of-stock handling and restocking', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    const uid = await seatedCustomerWithOrder(page);
    await page.getByRole('button', { name: /Pha chế/ }).click();
    const before = await state(page);
    await page.getByRole('button', { name: '⚡ Pha nhanh', exact: true }).click();
    await expect(page.getByText(/Long đang pha…/)).toBeVisible();
    await expect.poll(async () => (await state(page)).ledger.served, { timeout: 30_000 }).toBe(before.ledger.served + 1);
    expect((await state(page)).money).toBeGreaterThan(before.money);
    void uid;
    // empty the stock: the ticket shows it cannot be made
    await page.evaluate(() => { const P = (window as any).__pbm; P.setG((s: any) => ({ inventory: Object.fromEntries(Object.keys(s.inventory).map((k) => [k, 0])) })); });
    await seatedCustomerWithOrder(page);
    await expect(page.getByRole('button', { name: 'Hết nguyên liệu' })).toBeVisible();
    await page.getByRole('button', { name: 'Nhập hàng', exact: true }).click();
    await expect(page.getByText('Nhập hàng').first()).toBeVisible();
    const m0 = (await state(page)).money;
    await page.getByRole('button', { name: 'Nhập theo đề xuất' }).click();
    expect((await state(page)).money).toBeLessThan(m0);
    expect(errors).toEqual([]);
  });
});

test.describe('Dialogue', () => {
  test('talking to a regular through the UI pauses time and changes the relationship', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'setMinute', 90);
    const offer = await dbg<{ uid: number; dialogueId: string } | null>(page, 'offerDialogue', 'linh');
    expect(offer).not.toBeNull();
    const rel0 = await page.evaluate(() => (window as any).__pbm.G().relationships.linh);
    await page.getByRole('button', { name: /Khách/ }).first().click();
    await page.getByRole('button', { name: '💬 Trò chuyện' }).first().click();
    const box = page.getByTestId('dialogue-box');
    await expect(box).toBeVisible();
    const m0 = (await state(page)).minute;
    let chose = false;
    for (let i = 0; i < 60; i++) {
      if (!(await state(page)).dialogue) break;
      const choice = box.locator('button').filter({ hasText: /^[1-4]\s/ });
      if (await choice.count()) {
        await choice.first().click();
        chose = true;
      } else {
        await box.locator('button.btn-neon').click();
      }
      await sleep(120);
    }
    expect((await state(page)).dialogue).toBeNull();
    expect(chose).toBe(true);
    const s = await page.evaluate(() => (window as any).__pbm.G());
    expect(s.dialogueHistory).toContain(offer!.dialogueId);
    const rel = s.relationships.linh;
    expect(rel.affinity !== rel0.affinity || rel.memories.length > rel0.memories.length).toBe(true);
    // the clock did not run while talking (it may advance a little after closing the box)
    expect((await state(page)).minute - m0).toBeLessThan(3);
    // the journal records it
    await page.getByRole('button', { name: /Nhật ký/ }).click();
    await expect(page.getByText(/Trò chuyện với Linh/)).toBeVisible();
    expect(errors).toEqual([]);
  });
});
