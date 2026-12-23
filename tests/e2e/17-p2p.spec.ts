import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { trackErrors } from './helpers';

// P2P build (the Vercel deployment): no game server, the room creator's browser hosts the room over WebRTC.
// Signalling goes through a local PeerJS server here (scripts/peer-server.mjs) instead of the public 0.peerjs.com.
const URL = 'http://localhost:8790/';
const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  while (contexts.length) await contexts.pop()!.close().catch(() => undefined);
});

async function openGame(browser: Browser, path = '') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  contexts.push(ctx);
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  await page.goto(URL + path);
  await page.waitForFunction(() => !!(window as any).__pbm?.debug, null, { timeout: 30_000 });
  await expect(page.getByText('Đang lên đèn…')).toHaveCount(0, { timeout: 30_000 });
  return { page, errors };
}
const snap = (page: Page) => page.evaluate(() => {
  const P = (window as any).__pbm;
  const s = P.L().snapshot;
  return { status: P.L().status, error: P.L().error, players: s?.players ?? [], orders: s?.orders ?? [], music: s?.music, record: P.G().setup.record };
});

test('P2P lounge: host browser runs the room, guest joins by link, music request + drink + host leaving', async ({ browser }) => {
  test.setTimeout(120_000);
  const A = await openGame(browser);
  await A.page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
  await expect(A.page.getByText(/Kết nối trực tiếp giữa các trình duyệt/)).toBeVisible();
  await A.page.getByTestId('lounge-name').fill('Chủ');
  await A.page.getByRole('button', { name: /Tạo phòng mới/ }).click();
  await expect(A.page.getByTestId('lounge-count')).toContainText('1/16', { timeout: 20_000 });
  const code = (await A.page.getByTestId('lounge-room-code').innerText()).match(/[A-Z]{4}/)![0];

  const B = await openGame(browser, `?room=${code}`);
  await B.page.getByTestId('lounge-name').fill('Khách');
  await B.page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(B.page.getByTestId('lounge-count')).toContainText('2/16', { timeout: 20_000 });
  await expect(A.page.getByTestId('lounge-count')).toContainText('2/16');
  await expect(A.page.getByTestId('tag-Khách')).toBeVisible();
  await expect(B.page.getByTestId('tag-Chủ')).toBeVisible();

  // guest dances + chats, host sees it
  await B.page.getByRole('button', { name: 'Quẩy', exact: true }).click();
  await expect.poll(async () => (await snap(A.page)).players.find((p: any) => p.name === 'Khách')?.action).toBe('danceB');
  await B.page.getByTestId('lounge-chat').fill('xin chào!');
  await B.page.getByTestId('lounge-chat').press('Enter');
  await expect(A.page.getByTestId('tag-Khách')).toContainText('xin chào!');

  // music request → host plays it → both hear the same record
  await B.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  await B.page.getByRole('button', { name: 'Yêu cầu Underground Bass' }).click();
  await A.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  await A.page.getByTestId('queue-item').getByRole('button', { name: 'Phát ngay' }).click();
  await expect(B.page.getByTestId('now-playing')).toContainText('Underground Bass');
  await expect.poll(async () => [(await snap(A.page)).record, (await snap(B.page)).record]).toEqual(['underground_bass', 'underground_bass']);

  // drink ordered by the guest, made by Vy on the host's simulation
  await B.page.getByRole('button', { name: '🥤 Gọi đồ' }).click();
  await B.page.getByRole('button', { name: 'Trà đào' }).click();
  await expect.poll(async () => (await snap(B.page)).players.find((p: any) => p.name === 'Khách')?.drink, { timeout: 20_000 }).toBe('tra_dao');

  // host leaves → guest is told the room closed (no silent freeze)
  await A.page.getByRole('button', { name: '← Rời quán' }).click();
  await expect(B.page.getByText('Chủ phòng đã rời quán — phòng đã đóng.')).toBeVisible({ timeout: 10_000 });
  expect([...A.errors, ...B.errors]).toEqual([]);
});

test('P2P lounge: unknown room and a host tab that vanishes are both reported', async ({ browser }) => {
  test.setTimeout(90_000);
  const G = await openGame(browser, '?room=QQQQ');
  await G.page.getByTestId('lounge-name').fill('Lạc');
  await G.page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(G.page.getByTestId('lounge-error')).toContainText('Không tìm thấy phòng', { timeout: 20_000 });

  const A = await openGame(browser);
  await A.page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
  await A.page.getByTestId('lounge-name').fill('Chủ2');
  await A.page.getByRole('button', { name: /Tạo phòng mới/ }).click();
  await expect(A.page.getByTestId('lounge-count')).toContainText('1/16', { timeout: 20_000 });
  const code = (await A.page.getByTestId('lounge-room-code').innerText()).match(/[A-Z]{4}/)![0];
  const B = await openGame(browser, `?room=${code}`);
  await B.page.getByTestId('lounge-name').fill('Khách2');
  await B.page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(B.page.getByTestId('lounge-count')).toContainText('2/16', { timeout: 20_000 });
  // the host's whole browser context dies (crash / closed laptop)
  await contexts.splice(contexts.indexOf(A.page.context()), 1)[0].close();
  await expect(B.page.getByText(/Chủ phòng đã rời quán|Mất kết nối với chủ phòng/)).toBeVisible({ timeout: 15_000 });
  expect(B.errors).toEqual([]);
});
