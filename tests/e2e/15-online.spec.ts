import { test, expect, type Browser, type Page } from '@playwright/test';
import { trackErrors, sleep } from './helpers';

const URL = 'http://localhost:8788/';

async function openGame(browser: Browser, path = '') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  await page.goto(URL + path);
  await page.waitForFunction(() => !!(window as any).__pbm?.debug, null, { timeout: 30_000 });
  await expect(page.getByText('Đang lên đèn…')).toHaveCount(0, { timeout: 30_000 });
  contexts.push(ctx);
  return { page, errors };
}

// every test closes its browser contexts so idle WebGL pages don't steal GPU time from the next test
const contexts: import('@playwright/test').BrowserContext[] = [];
test.afterEach(async () => {
  while (contexts.length) await contexts.pop()!.close().catch(() => undefined);
});

const lounge = (page: Page) => page.evaluate(() => {
  const P = (window as any).__pbm;
  const s = P.L();
  return {
    status: s.status, you: s.you, code: s.snapshot?.code, players: s.snapshot?.players ?? [], queue: s.snapshot?.queue ?? [],
    orders: s.snapshot?.orders ?? [], music: s.snapshot?.music, phase: P.G().phase, record: P.G().setup.record, bpm: P.G().mix.master.bpm,
  };
});
const avatar = (page: Page, id: string) => page.evaluate((i) => {
  const P = (window as any).__pbm;
  const a = P.lounge.avatars.get(i);
  return a ? { x: a.pos.x, z: a.pos.z, clip: P.sim.debug.anim[`p_${i}`]?.clip ?? a.clip } : null;
}, id);

test('online lounge: two players meet, dance, chat, request & play music, order drinks, host hand-over', async ({ browser }) => {
  test.setTimeout(180_000);
  // ---- player A creates a room through the menu
  const A = await openGame(browser);
  await A.page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
  await A.page.getByTestId('lounge-name').fill('Mây');
  await A.page.getByRole('button', { name: 'Tóc búi' }).click();
  await A.page.getByRole('button', { name: /Tạo phòng mới/ }).click();
  await expect.poll(async () => (await lounge(A.page)).phase).toBe('online');
  const a0 = await lounge(A.page);
  expect(a0.code).toMatch(/^[A-Z]{4}$/);
  expect(a0.players[0]).toMatchObject({ name: 'Mây', look: 'an', host: true });
  await expect(A.page.getByTestId('lounge-room-code')).toContainText(a0.code);
  await expect(A.page.getByRole('button', { name: '🎚️ Mixer' })).toBeVisible(); // the creator is the DJ

  // ---- player B follows the invite link
  const B = await openGame(browser, `?room=${a0.code}`);
  await expect(B.page.getByTestId('lounge-code')).toHaveValue(a0.code);
  await B.page.getByTestId('lounge-name').fill('Bin');
  await B.page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect.poll(async () => (await lounge(B.page)).phase).toBe('online');
  await expect(A.page.getByTestId('lounge-count')).toContainText('2/16');
  await expect(B.page.getByRole('button', { name: '🎚️ Mixer' })).toHaveCount(0); // listeners have no mixer
  const bId = (await lounge(B.page)).you;
  await expect(A.page.getByTestId('tag-Bin')).toBeVisible();
  await expect(B.page.getByTestId('tag-Mây')).toBeVisible();

  // ---- B walks to the sidewalk dance floor and dances: A sees it
  await B.page.getByRole('button', { name: '📍 Sàn nhảy' }).click();
  await expect.poll(async () => (await avatar(A.page, bId))?.z ?? -9, { timeout: 15_000 }).toBeGreaterThan(0.3);
  await B.page.getByRole('button', { name: 'Nhảy', exact: true }).click();
  await expect.poll(async () => (await avatar(A.page, bId))?.clip).toBe('Dance');
  await B.page.getByRole('button', { name: 'Quẩy', exact: true }).click();
  await expect.poll(async () => (await avatar(A.page, bId))?.clip).toBe('DanceB');

  // ---- click on the 3D floor (inside, in front of the bar) moves A
  const aId = (await lounge(A.page)).you;
  const pt = await A.page.evaluate(() => (window as any).__pbm.debug.project(2.0, 0.31, -1.8));
  await A.page.mouse.click(pt.x, pt.y);
  await expect.poll(async () => (await avatar(A.page, aId))?.z ?? 9, { timeout: 15_000 }).toBeLessThan(-1.3);

  // ---- chat bubble
  await B.page.getByTestId('lounge-chat').fill('xin chào cả quán!');
  await B.page.getByTestId('lounge-chat').press('Enter');
  await expect(A.page.getByTestId('tag-Bin')).toContainText('xin chào cả quán!');

  // ---- music request → vote → host plays it → both clients switch record
  await B.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  await B.page.getByRole('button', { name: 'Yêu cầu Underground Bass' }).click();
  await expect(B.page.getByRole('button', { name: 'Yêu cầu Broken Radio' })).toBeDisabled(); // one open request each
  await A.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  await expect(A.page.getByTestId('queue-item')).toContainText('Underground Bass');
  await A.page.getByTestId('queue-item').getByRole('button', { name: /▲/ }).click();
  await expect(A.page.getByTestId('queue-item').getByRole('button', { name: /▲ 2/ })).toBeVisible();
  await A.page.getByRole('button', { name: 'Phát ngay' }).click();
  await expect.poll(async () => (await lounge(B.page)).record).toBe('underground_bass');
  await expect.poll(async () => (await lounge(A.page)).record).toBe('underground_bass');
  await expect(B.page.getByTestId('now-playing')).toContainText('Underground Bass');
  await expect(B.page.getByTestId('now-playing')).toContainText('yêu cầu của Bin');

  // ---- host mixer changes reach the listener
  await A.page.evaluate(() => (window as any).__pbm.MixerController.setMaster({ bpm: 97 }));
  await expect.poll(async () => (await lounge(B.page)).bpm).toBe(97);
  // audio really plays on both sides
  for (const p of [A.page, B.page]) expect(await p.evaluate(() => (window as any).__pbm.debug.audio().state)).toBe('running');

  // ---- drinks: Vy makes B's drink, B ends up holding it
  await B.page.getByRole('button', { name: '🥤 Gọi đồ' }).click();
  await B.page.getByRole('button', { name: 'Trà đào' }).click();
  await expect.poll(async () => (await A.page.evaluate(() => (window as any).__pbm.sim.debug.anim.vy?.clip)), { timeout: 5000 }).toMatch(/ShakeDrink|PourDrink/);
  await expect.poll(async () => (await lounge(A.page)).players.find((p: any) => p.id === bId)?.drink, { timeout: 15_000 }).toBe('tra_dao');
  await B.page.getByRole('button', { name: 'Đứng', exact: true }).click();
  await expect.poll(async () => (await avatar(A.page, bId))?.clip, { timeout: 15_000 }).toBe('StandDrink');

  // ---- the host leaves: B becomes DJ
  await A.page.getByRole('button', { name: '← Rời quán' }).click();
  await expect.poll(async () => (await lounge(A.page)).phase).toBe('menu');
  await expect(B.page.getByTestId('lounge-count')).toContainText('1/16');
  await expect(B.page.getByRole('button', { name: '🎚️ Mixer' })).toBeVisible();
  // leaving the lounge did not touch A's single-player save slot
  expect(await A.page.evaluate(() => localStorage.getItem('pbm_save_slot_0'))).toBeNull();

  expect(A.errors).toEqual([]);
  expect(B.errors).toEqual([]);
});

test('online lounge: unknown room code is reported, not a silent failure', async ({ browser }) => {
  const { page, errors } = await openGame(browser);
  await page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
  await page.getByTestId('lounge-name').fill('Khách');
  await page.getByTestId('lounge-code').fill('ZZZZ');
  await page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(page.getByTestId('lounge-error')).toContainText('Không tìm thấy phòng này.');
  expect((await lounge(page)).phase).toBe('menu');
  expect(errors).toEqual([]);
});

test('online lounge: 8 players in one room stay smooth', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await openGame(browser);
  await host.page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
  await host.page.getByTestId('lounge-name').fill('Host');
  await host.page.getByRole('button', { name: /Tạo phòng mới/ }).click();
  await expect.poll(async () => (await lounge(host.page)).phase).toBe('online');
  const code = (await lounge(host.page)).code;
  // 7 lightweight bots over raw WebSockets (same protocol as the game)
  await host.page.evaluate(async (c) => {
    const bots: WebSocket[] = [];
    for (let i = 0; i < 7; i++) {
      const ws = new WebSocket(`ws://${location.host}/ws`);
      await new Promise((r) => (ws.onopen = r));
      ws.send(JSON.stringify({ t: 'join', v: 1, name: `Bot${i + 1}`, look: ['linh', 'nam', 'an', 'minh', 'thao', 'huy', 'walkin_2'][i], room: c }));
      bots.push(ws);
    }
    (window as any).__bots = bots;
    let k = 0;
    (window as any).__botTimer = setInterval(() => {
      k++;
      bots.forEach((ws, i) => {
        ws.send(JSON.stringify({ t: 'move', x: -2.5 + i * 0.8, z: k % 2 ? 0.6 : 1.3 }));
        ws.send(JSON.stringify({ t: 'action', action: ['dance', 'danceB', 'cheer'][i % 3] }));
      });
    }, 2500);
  }, code);
  await expect(host.page.getByTestId('lounge-count')).toContainText('8/16');
  await sleep(6000);
  const fps: number[] = [];
  for (let i = 0; i < 8; i++) {
    fps.push((await host.page.evaluate(() => (window as any).__pbm.debug.renderer())).fps);
    await sleep(500);
  }
  await host.page.screenshot({ path: 'docs/screenshots/online_lounge.png' });
  console.log('LOUNGE_FPS', JSON.stringify(fps));
  expect(Math.min(...fps)).toBeGreaterThanOrEqual(30);
  expect(host.errors).toEqual([]);
});
