import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { boot, state, dbg, sleep } from './helpers';

test.describe('Performance & memory', () => {
  test('FPS / draw calls per graphics preset in a busy rainy night', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await boot(page);
    await page.evaluate(async () => { const P = (window as any).__pbm; await P.GameStateManager.newGame(0, 7); P.debug.autoplayStep(); });
    await dbg(page, 'setMinute', 150);
    for (let i = 0; i < 9; i++) await dbg(page, 'spawn', 'walkin', { seated: true });
    await dbg(page, 'triggerEvent', 'rain');
    await page.getByTestId('event-banner').getByRole('button').first().click();
    await page.evaluate(() => (window as any).__pbm.setG((s: any) => ({ weather: { ...s.weather, rain: 0.8, target: 0.8 } })));
    const out: Record<string, unknown> = {};
    for (const g of ['high', 'medium', 'low']) {
      await page.evaluate((gg) => (window as any).__pbm.setG((s: any) => ({ settings: { ...s.settings, graphics: gg } })), g);
      await sleep(3000);
      const samples: any[] = [];
      for (let i = 0; i < 10; i++) {
        samples.push(await dbg(page, 'renderer'));
        await sleep(500);
      }
      const avg = (k: string) => Math.round(samples.reduce((a, b) => a + b[k], 0) / samples.length);
      out[g] = { fpsAvg: avg('fps'), fpsMin: Math.min(...samples.map((s) => s.fps)), drawCalls: avg('drawCalls'), triangles: avg('triangles'), geometries: avg('geometries'), textures: avg('textures'), guests: (await state(page)).guests };
    }
    fs.mkdirSync('docs/qa', { recursive: true });
    fs.writeFileSync('docs/qa/perf-presets.json', JSON.stringify(out, null, 2));
    console.log('PERF', JSON.stringify(out));
    for (const g of ['high', 'medium', 'low']) expect((out[g] as any).fpsMin, g).toBeGreaterThanOrEqual(30);
    expect(errors).toEqual([]);
  });

  test('no memory / GPU resource leak over repeated nights, menus and panels', async ({ page }) => {
    test.setTimeout(400_000);
    const errors = await boot(page);
    const cdp = await page.context().newCDPSession(page);
    const measure = async (label: string) => {
      await page.evaluate(() => (window as any).__pbm.setG({ panel: null }));
      await sleep(1500);
      await cdp.send('HeapProfiler.collectGarbage');
      await sleep(300);
      await cdp.send('HeapProfiler.collectGarbage');
      const heap = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number };
      const r = await dbg(page, 'renderer');
      const dom = await page.evaluate(() => document.getElementsByTagName('*').length);
      const listeners = (await cdp.send('Memory.getDOMCounters')) as { documents: number; nodes: number; jsEventListeners: number };
      return { label, heapMB: +(heap.usedSize / 1048576).toFixed(1), geometries: r.geometries, textures: r.textures, programs: r.programs, sceneObjects: r.sceneObjects, dom, listeners: listeners.jsEventListeners };
    };
    const rows = [await measure('boot (menu)')];
    for (let cycle = 1; cycle <= 10; cycle++) {
      await page.evaluate(async () => { const P = (window as any).__pbm; await P.GameStateManager.newGame(0, 7); P.debug.autoplayStep(); });
      await dbg(page, 'setMinute', 40);
      await dbg(page, 'fastForward', 150, { autoplay: true }); // ~guests come and go
      for (let i = 0; i < 8; i++) for (const p of ['mixer', 'bar', 'customers', 'journal', 'upgrades', 'records']) await page.evaluate((pp) => (window as any).__pbm.setG({ panel: pp }), p);
      await dbg(page, 'triggerEvent', 'power');
      await page.getByTestId('event-banner').getByRole('button').first().click();
      await page.evaluate(() => (window as any).__pbm.GameStateManager.backToMenu());
      rows.push(await measure(`after night ${cycle} → menu`));
    }
    fs.writeFileSync('docs/qa/perf-memory.json', JSON.stringify(rows, null, 2));
    console.log('MEM', JSON.stringify(rows));
    const first = rows[1];
    const last = rows[rows.length - 1];
    expect(last.heapMB, 'JS heap growth after 3 more nights').toBeLessThan(first.heapMB * 1.2 + 5);
    expect(last.geometries - first.geometries, 'GPU geometries').toBeLessThanOrEqual(20);
    expect(last.textures - first.textures, 'GPU textures').toBeLessThanOrEqual(4);
    // pedestrians / riders on the street at the moment of measuring swing the count by one character (±42 objects):
    // a leak shows as a rising floor, so compare the floor of the last 3 cycles
    const objFloor = Math.min(...rows.slice(-3).map((r) => r.sceneObjects));
    expect(objFloor - first.sceneObjects, 'scene graph objects').toBeLessThanOrEqual(60);
    expect(last.dom - first.dom, 'DOM nodes').toBeLessThanOrEqual(80);
    // CDP's listener count swings with listeners awaiting GC (e.g. 2035 ↔ 3083): compare the floor of the last 3 cycles
    const floor = Math.min(...rows.slice(-3).map((r) => r.listeners));
    expect(floor - first.listeners, 'event listeners').toBeLessThanOrEqual(20);
    expect(errors).toEqual([]);
  });
});
