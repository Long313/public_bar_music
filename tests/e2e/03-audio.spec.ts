import { test, expect, type Page } from '@playwright/test';
import { boot, newGameViaUI, state, dbg, sleep } from './helpers';

async function openShopWithMusic(page: Page) {
  await page.getByRole('button', { name: 'Bật loa' }).click();
  await page.getByRole('button', { name: 'Mở cửa kính' }).click();
  await page.getByRole('button', { name: 'Mixer' }).click();
  await expect(page.getByText('Mixer · 8 kênh')).toBeVisible();
}

/** Drag a knob (identified by its label) vertically by dy pixels. */
async function dragKnob(page: Page, label: string, dy: number) {
  const knob = page.locator(`div[title="${label}"] > div.relative`).first();
  const b = (await knob.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + (dy * i) / 6);
  await page.mouse.up();
}

test.describe('Audio mixer', () => {
  test('presets, BPM, mute/solo and styles drive the real Web Audio graph', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShopWithMusic(page);
    expect((await dbg(page, 'audio')).state).toBe('running');
    await page.getByRole('button', { name: /Underground Bass/ }).first().click();
    await expect.poll(async () => (await state(page)).record).toBe('underground_bass');
    // the music really plays: the master analyser sees signal
    await expect.poll(async () => (await dbg(page, 'audio')).rms, { timeout: 10_000 }).toBeGreaterThan(0.02);
    const bpm0 = (await state(page)).mix.bpm;
    await page.getByRole('button', { name: '+', exact: true }).click();
    await page.getByRole('button', { name: '+', exact: true }).click();
    expect((await state(page)).mix.bpm).toBe(bpm0 + 4);
    await expect.poll(async () => (await dbg(page, 'audio')).bpm).toBe(bpm0 + 4);
    // mute the first channel (drums) and solo the second
    const mutes = page.getByRole('button', { name: 'M', exact: true });
    await mutes.first().click();
    expect(await page.evaluate(() => (window as any).__pbm.G().mix.channels.drums.mute)).toBe(true);
    await mutes.first().click();
    const solos = page.getByRole('button', { name: 'S', exact: true });
    await solos.nth(1).click();
    expect(await page.evaluate(() => Object.entries((window as any).__pbm.G().mix.channels).filter(([, c]: any) => c.solo).map(([k]) => k))).toEqual(['bass']);
    await solos.nth(1).click();
    // pattern style buttons
    await page.getByRole('button', { name: 'Gãy', exact: true }).click();
    expect(await page.evaluate(() => (window as any).__pbm.G().mix.styles.drums)).toBe('broken');
    expect(errors).toEqual([]);
  });

  test('bass knob changes EQ gain, bass pressure and neighbourhood heat', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShopWithMusic(page);
    await page.getByRole('button', { name: /Underground Bass/ }).first().click();
    await sleep(1500);
    const before = await state(page);
    await dragKnob(page, 'Bass', 120); // drag down → cut
    await sleep(300);
    const cut = await state(page);
    expect(cut.mix.bass).toBeLessThan(before.mix.bass - 4);
    await expect.poll(async () => (await dbg(page, 'audio')).eqLowGain).toBeCloseTo(cut.mix.bass, 0);
    await dragKnob(page, 'Bass', -260); // drag up → boost
    await sleep(300);
    const boost = await state(page);
    expect(boost.mix.bass).toBeGreaterThan(8);
    await expect.poll(async () => (await dbg(page, 'audio')).eqLowGain).toBeCloseTo(boost.mix.bass, 0);
    // gameplay analysis follows the knob (heat & customer taste depend on it)
    await expect.poll(async () => (await state(page)).analysis.bass, { timeout: 10_000 }).toBeGreaterThan(cut.analysis.bass + 0.05);
    // double-click resets to 0 dB
    await page.locator('div[title="Bass"] > div.relative').first().dblclick();
    expect((await state(page)).mix.bass).toBe(0);
    expect(errors).toEqual([]);
  });

  test('speaker cones pump with the music and stop when speakers are off', async ({ page }) => {
    const errors = await boot(page);
    await newGameViaUI(page);
    await openShopWithMusic(page);
    await page.getByRole('button', { name: /Underground Bass/ }).first().click();
    const woofer = (await dbg<string[]>(page, 'names', 'Woofer_'))[0];
    expect(woofer).toBeTruthy();
    const sample = async () => {
      const v: number[] = [];
      for (let i = 0; i < 25; i++) {
        v.push((await dbg(page, 'object', woofer)).scale[0]);
        await sleep(60);
      }
      return { max: Math.max(...v), min: Math.min(...v) };
    };
    await sleep(1500);
    const on = await sample();
    expect(on.max, `woofer scale range ${on.min}..${on.max}`).toBeGreaterThan(1.004);
    expect(on.max - on.min).toBeGreaterThan(0.002);
    await page.evaluate(() => (window as any).__pbm.Actions.toggleSpeakers());
    await sleep(500);
    const off = await sample();
    expect(off.max).toBeCloseTo(1, 4);
    expect(errors).toEqual([]);
  });
});
