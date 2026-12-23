import { test, expect, type Browser, type Page } from '@playwright/test';
import { trackErrors } from './helpers';

/**
 * YouTube requests in the Online Lounge. YouTube itself is replaced by a stub of the IFrame Player API + oEmbed so the
 * test is deterministic and offline; a real-YouTube check is done by scripts/yt-live-check.mjs.
 */
const GAME = 'http://localhost:8788/';
const VID = 'jfKfPfyJRdk';
const NO_EMBED = 'AAAAAAAAAAA';

const FAKE_API = `
(() => {
  const players = [];
  window.__ytFake = {
    players,
    loads: [],
    end() { players.forEach((p) => p._state(0)); },
    error(code) { players.forEach((p) => p._opts.events.onError && p._opts.events.onError({ data: code })); },
  };
  class Player {
    constructor(el, opts) {
      this._opts = opts; this._st = -1; this._t0 = 0; this._start = 0; this._id = '';
      const f = document.createElement('iframe'); f.setAttribute('data-fake-yt', '1'); f.src = 'about:blank';
      el.replaceWith(f); this._el = f; players.push(this);
      setTimeout(() => opts.events.onReady && opts.events.onReady({ target: this }), 30);
    }
    _state(s) { this._st = s; this._opts.events.onStateChange && this._opts.events.onStateChange({ data: s, target: this }); }
    loadVideoById(o) {
      this._id = o.videoId; this._start = o.startSeconds || 0; this._t0 = Date.now();
      window.__ytFake.loads.push({ id: o.videoId, start: this._start, host: this._opts.host });
      this._state(3);
      setTimeout(() => this._state(1), 60);
    }
    playVideo() { this._state(1); } pauseVideo() { this._state(2); }
    seekTo(s) { this._start = s; this._t0 = Date.now(); }
    setVolume(v) { this.volume = v; }
    getCurrentTime() { return this._start + (Date.now() - this._t0) / 1000; }
    getDuration() { return 42; }
    getPlayerState() { return this._st; }
    getVideoData() { return { title: 'Tên từ trình phát', video_id: this._id }; }
    destroy() { this._el.remove(); players.splice(players.indexOf(this), 1); }
  }
  window.YT = { Player };
  setTimeout(() => window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(), 0);
})();`;

const contexts: import('@playwright/test').BrowserContext[] = [];
test.afterEach(async () => {
  while (contexts.length) await contexts.pop()!.close().catch(() => undefined);
});

async function openGame(browser: Browser, path = '') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  contexts.push(ctx);
  await ctx.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_API }));
  await ctx.route('https://www.youtube.com/oembed**', (r) => {
    const u = new URL(r.request().url()).searchParams.get('url') ?? '';
    if (u.includes(NO_EMBED)) return r.fulfill({ status: 401, body: 'Unauthorized' });
    if (u.includes(VID)) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'lofi hip hop radio 📚' }) });
    return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: 'Not Found' });
  });
  await ctx.route('https://i.ytimg.com/**', (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  await page.goto(GAME + path);
  await page.waitForFunction(() => !!(window as any).__pbm?.debug, null, { timeout: 30_000 });
  await expect(page.getByText('Đang lên đèn…')).toHaveCount(0, { timeout: 30_000 });
  return { page, errors };
}

const music = (page: Page) => page.evaluate(() => {
  const P = (window as any).__pbm;
  const s = P.L().snapshot;
  return { music: s?.music, queue: s?.queue ?? [], ext: P.AudioEngine.externalMusicOn, loads: (window as any).__ytFake?.loads ?? [] };
});

test('YouTube request: link → queue → host plays → everyone hears the embed in sync → back to the record', async ({ browser }) => {
  test.setTimeout(240_000);
  const A = await openGame(browser);
  await A.page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
  await A.page.getByTestId('lounge-name').fill('DJ Mây');
  await A.page.getByRole('button', { name: /Tạo phòng mới/ }).click();
  await expect(A.page.getByTestId('lounge-room-code')).toBeVisible();
  const code = await A.page.evaluate(() => (window as any).__pbm.L().snapshot.code);

  const B = await openGame(browser, `?room=${code}`);
  await B.page.getByTestId('lounge-name').fill('Bin');
  await B.page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(A.page.getByTestId('lounge-count')).toContainText('2/16');

  // ---- B: invalid link, video that blocks embedding, then a good one
  await B.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  const input = B.page.getByTestId('yt-input');
  await input.fill('https://vimeo.com/123');
  await B.page.getByTestId('yt-form').getByRole('button', { name: 'Yêu cầu' }).click();
  await expect(B.page.getByTestId('yt-msg')).toContainText('Link chưa đúng');
  await input.fill(`https://youtu.be/${NO_EMBED}`);
  await B.page.getByTestId('yt-form').getByRole('button', { name: 'Yêu cầu' }).click();
  await expect(B.page.getByTestId('yt-msg')).toContainText('không cho phát nhúng');
  expect((await music(B.page)).queue).toHaveLength(0);
  await input.fill(`https://www.youtube.com/watch?v=${VID}&t=3s`);
  await B.page.getByTestId('yt-form').getByRole('button', { name: 'Yêu cầu' }).click();
  await expect(B.page.getByTestId('yt-msg')).toContainText('lofi hip hop radio');
  await expect(B.page.getByTestId('queue-item')).toContainText('lofi hip hop radio 📚');
  await expect(B.page.getByTestId('yt-form').getByRole('button', { name: 'Yêu cầu' })).toBeDisabled(); // one open request

  // ---- A (DJ) sees it in the queue and plays it now
  await A.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  await expect(A.page.getByTestId('queue-item')).toContainText('lofi hip hop radio 📚');
  await A.page.getByTestId('queue-item').getByRole('button', { name: 'Phát ngay' }).click();

  for (const P of [A, B]) {
    await expect(P.page.getByTestId('yt-box')).toBeVisible();
    await expect(P.page.getByTestId('now-playing')).toContainText('lofi hip hop radio 📚');
    await expect(P.page.getByTestId('now-playing')).toContainText('yêu cầu của Bin');
    await expect.poll(async () => (await music(P.page)).ext).toBe(true); // generated record silenced
    await expect.poll(async () => (await music(P.page)).loads.map((l: { id: string }) => l.id)).toContain(VID);
    const l = (await music(P.page)).loads.at(-1);
    expect(l.host).toBe('https://www.youtube-nocookie.com');
    // player is visible and ≥ 200×200 (YouTube API terms)
    const box = await P.page.getByTestId('yt-player').boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.height).toBeGreaterThanOrEqual(200);
  }
  // the host's player reported the real length
  await expect.poll(async () => (await music(B.page)).music.seconds).toBe(42);

  // ---- wall TV: the camera turns to the TV and the same player is laid exactly over its screen
  const tvRect = (page: Page) => page.evaluate(() => {
    const v = (window as any).__pbm.tvView;
    return { visible: v.visible, x: v.left, y: v.top, w: v.width, h: v.height, focus: (window as any).__pbm.G().focus.kind };
  });
  for (const P of [A, B]) {
    await expect.poll(async () => (await tvRect(P.page)).focus).toBe('tv');
    await expect(P.page.getByTestId('yt-box')).toHaveAttribute('data-on-tv', '1', { timeout: 10_000 });
    await expect(P.page.getByTestId('yt-on-tv')).toBeVisible();
    await P.page.waitForTimeout(1500); // camera settles
    const tv = await tvRect(P.page);
    const box = (await P.page.getByTestId('yt-player').boundingBox())!;
    expect(Math.abs(box.x - tv.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(box.y - tv.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(box.width - tv.w)).toBeLessThanOrEqual(2);
    expect(box.width).toBeGreaterThanOrEqual(200);
    expect(box.height).toBeGreaterThanOrEqual(200);
    expect((await music(P.page)).loads.length).toBe(1); // moved onto the TV without reloading the video
  }
  await A.page.screenshot({ path: 'test-results/yt-tv.png' });
  // overview: the TV is too small on screen → the player goes back to the box, still ≥ 200 px, same iframe
  await B.page.getByTestId('yt-tv').click();
  await expect(B.page.getByTestId('yt-box')).toHaveAttribute('data-on-tv', '0', { timeout: 10_000 });
  await B.page.waitForTimeout(300);
  const docked = (await B.page.getByTestId('yt-player').boundingBox())!;
  expect(docked.height).toBeGreaterThanOrEqual(200);
  expect(docked.width).toBeGreaterThanOrEqual(200);
  expect((await music(B.page)).loads.length).toBe(1);
  await B.page.getByTestId('yt-tv').click();
  await expect(B.page.getByTestId('yt-box')).toHaveAttribute('data-on-tv', '1', { timeout: 10_000 });
  // a panel over the scene → the player never stays under it
  await B.page.getByRole('button', { name: '🥤 Gọi đồ' }).click();
  await expect(B.page.getByTestId('yt-box')).toHaveAttribute('data-on-tv', '0');
  await B.page.getByRole('button', { name: '🥤 Gọi đồ' }).click();

  // ---- late joiner starts mid-song (seeks to the room clock)
  await A.page.waitForTimeout(2500);
  const C = await openGame(browser, `?room=${code}`);
  await C.page.getByTestId('lounge-name').fill('Chi');
  await C.page.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(C.page.getByTestId('yt-box')).toBeVisible();
  await expect.poll(async () => (await music(C.page)).loads.length).toBeGreaterThan(0);
  expect((await music(C.page)).loads[0].start).toBeGreaterThan(1.5);

  // ---- local "turn off on my machine" only affects this client
  await C.page.getByTestId('yt-toggle').click();
  await expect(C.page.getByTestId('yt-player')).toHaveCount(0);
  await expect(A.page.getByTestId('yt-player')).toBeVisible();

  // ---- video ends on the host → the room goes back to the record, the embed disappears, music comes back
  await A.page.evaluate(() => (window as any).__ytFake.end());
  for (const P of [A, B, C]) {
    await expect(P.page.getByTestId('yt-box')).toHaveCount(0);
    await expect.poll(async () => (await music(P.page)).ext).toBe(false);
  }
  expect((await music(A.page)).music).toMatchObject({ yt: null, track: 'midnight_lofi' });

  // the camera left the TV with the video
  await expect.poll(() => A.page.evaluate(() => (window as any).__pbm.G().focus.kind)).toBe('overview');

  // ---- DJ plays a link directly; it cannot be embedded → skipped for everyone
  // (the music panel closed itself when the first video started, to show the TV)
  await expect(A.page.getByTestId('yt-input')).toHaveCount(0);
  await A.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
  const loadsBefore = (await music(A.page)).loads.length;
  await A.page.getByTestId('yt-input').fill(VID);
  await A.page.getByTestId('yt-form').getByRole('button', { name: 'Phát ngay' }).click();
  await expect(B.page.getByTestId('yt-box')).toBeVisible();
  // the host's (new) player has loaded the video before YouTube reports the embed error
  await expect.poll(async () => (await music(A.page)).loads.length).toBeGreaterThan(loadsBefore);
  await A.page.evaluate(() => (window as any).__ytFake.error(150));
  await expect(B.page.getByTestId('yt-box')).toHaveCount(0);
  await expect(B.page.getByTestId('lounge-log')).toContainText('không cho phát nhúng');

  for (const P of [A, B, C]) expect(P.errors.filter((e) => !/ERR_|ytimg|Failed to load resource/.test(e))).toEqual([]);
});
