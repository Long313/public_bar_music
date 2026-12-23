import { test, expect } from '@playwright/test';
import { boot, newGameViaUI } from './helpers';

/** Rain: people out on the street are under an umbrella or in a poncho; riders wear ponchos; dry nights they don't. */
test('rain gear: passers-by, riders and arriving guests', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await boot(page);
  await newGameViaUI(page);
  const peds = () => page.evaluate(() => (window as any).__pbm.sim.debug.pedestrians as { key: string; clip: string }[]);

  // ---- dry: plain walkers
  await page.evaluate(() => (window as any).__pbm.setG((s: any) => ({ weather: { ...s.weather, rain: 0, target: 0 } })));
  await expect.poll(async () => (await peds()).length, { timeout: 30_000 }).toBeGreaterThan(0);
  for (const p of await peds()) {
    expect(p.key).not.toContain('~');
    expect(p.clip).toBe('Walk');
  }

  // ---- heavy rain: every passer-by on the street has an umbrella or a hooded poncho
  await page.evaluate(() => (window as any).__pbm.setG((s: any) => ({ weather: { ...s.weather, rain: 0.85, target: 0.85, label: 'Mưa lớn' } })));
  await page.waitForTimeout(500); // walkers already out open their umbrellas on the next frame
  const seen = new Map<string, string>();
  await expect.poll(async () => {
    for (const p of await peds()) seen.set(p.key, p.clip);
    return seen.size;
  }, { timeout: 60_000 }).toBeGreaterThanOrEqual(3);
  const now = await peds();
  for (const p of now) {
    // somebody who set off before the shower opens an umbrella; a poncho wearer walks normally
    const covered = p.clip === 'WalkUmbrella' || p.key.endsWith('~hood');
    expect(covered, JSON.stringify(p)).toBe(true);
  }
  for (const [k, clip] of seen) if (!k.endsWith('~hood')) expect(clip).toBe('WalkUmbrella');
  // umbrella prop actually shown on a pedestrian using it
  const umbrellaVisible = await page.evaluate(() => {
    let shown = 0;
    (window as any).__pbm.debug.scene?.()?.traverse?.((o: any) => {
      if (o.name === 'Prop_Umbrella' && o.visible) {
        let p = o;
        let vis = true;
        while (p) {
          if (p.visible === false) vis = false;
          p = p.parent;
        }
        if (vis) shown++;
      }
    });
    return shown;
  });
  console.log('UMBRELLAS_VISIBLE', umbrellaVisible);

  // ---- riders pull on ponchos
  await page.evaluate(() => (window as any).__pbm.setG((s: any) => ({ weather: { ...s.weather, rain: 0.85, target: 0.85 } })));
  await expect.poll(async () => page.evaluate(() => ((window as any).__pbm.sim.debug.riders as string[]).filter(Boolean).every((k) => k.endsWith('~coat'))), { timeout: 30_000 }).toBe(true);

  // ---- guests walking up the open sidewalk use an umbrella
  await page.evaluate(() => (window as any).__pbm.setG({ minute: 60, speed: 3 }));
  await expect.poll(async () => page.evaluate(() => {
    const P = (window as any).__pbm;
    // keep it pouring (rain eases off by itself over game minutes)
    P.setG((st: any) => ({ weather: { ...st.weather, rain: 0.85, target: 0.85 } }));
    const s = P.sim;
    return s.customers.some((c: any) => !c.onBike && c.pos.z > 0.9 && c.clip === 'WalkUmbrella');
  }), { timeout: 90_000 }).toBe(true);
  await page.evaluate(() => (window as any).__pbm.setG({ speed: 1 }));
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/screenshots/rain_street.png' });
  expect(errors).toEqual([]);
});
