import { test, expect } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, sleep } from './helpers';

test.describe('Characters', () => {
  test('every animation clip plays on the rig (Long) and moves the skeleton', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await boot(page);
    await newGameViaUI(page);
    const all = await dbg<string[]>(page, 'clips');
    expect(all).toHaveLength(38); // + umbrella/tray clips (v0.7) + 6 dance moves (v0.8)
    const problems: string[] = [];
    for (const clip of all) {
      await dbg(page, 'playStaffClip', clip);
      await sleep(450); // cross-fade 0.35 s
      const a = await dbg(page, 'anim', 'long');
      // some clips hold a pose on purpose (sipping, looking around): sample for 1.5 s before calling it frozen
      let b = a;
      let moved = false;
      for (let k = 0; k < 6 && !moved; k++) {
        await sleep(250);
        b = await dbg(page, 'anim', 'long');
        moved = Math.abs(b.pose - a.pose) > 1e-4;
      }
      if (a?.clip !== clip) problems.push(`${clip}: playing ${a?.clip}`);
      else if (b.weight < 0.95) problems.push(`${clip}: weight ${b.weight}`);
      else if (!['SitDown', 'StandUp'].includes(clip) && !moved) problems.push(`${clip}: skeleton not moving`);
    }
    expect(problems).toEqual([]);
    await dbg(page, 'playStaffClip', null);
    expect(errors).toEqual([]);
  });

  test('customers walk in, sit, order, drink and leave with matching animations', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await boot(page);
    await newGameViaUI(page);
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'setMinute', 60);
    await dbg(page, 'setSpeed', 4);
    const uid = await dbg<number>(page, 'spawn', 'walkin');
    const cust = async () => (await dbg<any[]>(page, 'customers')).find((c) => c.uid === uid);
    // walking in on the road with the Walk clip
    await expect.poll(async () => (await dbg(page, 'anim', `c${uid}`))?.clip).toBe('Walk');
    const seen = new Set<string>();
    await expect.poll(async () => { const c = await cust(); seen.add(c?.state); return c?.state; }, { timeout: 60_000, intervals: [100] }).toBe('seated');
    expect([...seen]).toContain('toSeat');
    await expect.poll(async () => (await cust())?.waiting, { timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await state(page)).orders).toBeGreaterThan(0);
    // seated idle clips are the sitting family
    const seatedClip = (await dbg(page, 'anim', `c${uid}`)).clip;
    expect(['SitDown', 'SitIdle', 'Talk', 'Laugh', 'LookAround', 'CheckPhone', 'HeadBob', 'Sleepy', 'SitAngry', 'DrinkCoffee']).toContain(seatedClip);
    const served0 = (await state(page)).ledger.served;
    await page.evaluate((u) => (window as any).__pbm.BarSystem.quickCraft(u), uid);
    await expect.poll(async () => (await state(page)).ledger.served, { timeout: 40_000 }).toBe(served0 + 1);
    // the drinking clip with the cup prop
    await expect.poll(async () => (await dbg(page, 'anim', `c${uid}`))?.clip, { timeout: 10_000 }).toBe('DrinkCoffee');
    // make them leave: they stand up, walk away and are removed from the scene
    await page.evaluate((u) => { const P = (window as any).__pbm; const c = P.sim.customers.find((x: any) => x.uid === u); P.CustomerSystem.leave(c, 'test'); }, uid);
    await expect.poll(async () => (await dbg(page, 'anim', `c${uid}`))?.clip).toMatch(/StandUp|Walk|Leave/);
    // cup left on the table (checked as they get up: under load the staff may already have cleared it by the time they're gone)
    expect((await state(page)).dirty).toBeGreaterThan(0);
    await expect.poll(async () => await cust(), { timeout: 60_000 }).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test('natural arrivals once the shop is open, plus takeaway riders', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await boot(page);
    await newGameViaUI(page);
    await page.evaluate(() => (window as any).__pbm.debug.autoplayStep());
    await dbg(page, 'setMinute', 40);
    await dbg(page, 'fastForward', 70, { autoplay: true });
    const s = await state(page);
    expect(s.ledger.customers).toBeGreaterThan(2);
    expect(s.ledger.served).toBeGreaterThan(0);
    const uid = await dbg<number>(page, 'spawn', 'walkin', { takeaway: true });
    await expect.poll(async () => (await dbg(page, 'anim', `c${uid}`))?.clip).toBe('Ride');
    expect(errors).toEqual([]);
  });

  test('a test customer can loop any clip (debug animation viewer)', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    for (const clip of ['Dance', 'Wave', 'PlayGuitar', 'Angry']) {
      const uid = await dbg<number>(page, 'playCustomerClip', clip);
      await expect.poll(async () => (await dbg(page, 'anim', `c${uid}`))?.clip).toBe(clip);
    }
    await dbg(page, 'clearDebugCustomer');
    expect(errors).toEqual([]);
  });
});
