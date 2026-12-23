import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { boot, newGameViaUI, state, dbg, finishNightViaUI } from './helpers';

test('automation plays a full in-game week (7-day trial) through to an ending', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await boot(page);
  await newGameViaUI(page, { season: 7 });
  const days: any[] = [];
  for (let d = 1; d <= 7; d++) {
    expect((await state(page)).day).toBe(d);
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'fastForward', 300, { autoplay: true });
    await finishNightViaUI(page);
    const s = await page.evaluate(() => { const g = (window as any).__pbm.G(); return { money: g.money, rep: Math.round(g.reputation), identity: Math.round(g.identityScore), dialogues: g.dialogueHistory.length, events: g.eventHistory.filter((e: any) => e.day === g.day).map((e: any) => e.id), h: g.dayHistory[g.dayHistory.length - 1] }; });
    days.push({ day: d, ...s.h, money: s.money, reputation: s.rep, identityScore: s.identity, dialoguesTotal: s.dialogues, events: s.events });
    console.log('DAY', JSON.stringify(days[days.length - 1]));
    await page.getByRole('button', { name: d < 7 ? 'Ngày tiếp theo ▸' : 'Xem kết thúc ▸' }).click();
  }
  await expect.poll(async () => (await state(page)).phase).toBe('ending');
  const ending = (await state(page)).endingId;
  fs.mkdirSync('docs/qa', { recursive: true });
  fs.writeFileSync('docs/qa/week.json', JSON.stringify({ days, ending, errors }, null, 2));
  expect(days).toHaveLength(7);
  expect(days.every((d) => d.customers > 0)).toBe(true);
  expect(ending).toMatch(/tan_so_0|hoa_tan|dong_cua/);
  expect(errors).toEqual([]);
});
