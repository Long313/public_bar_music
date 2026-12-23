// Real-YouTube check for Online Lounge requests (needs internet): two players, the DJ plays a real video, both
// embeds must reach PLAYING and stay within a few seconds of each other. Usage:
//   npm run build:qa && node server/index.ts --static dist-qa --port 8788 &  node scripts/yt-live-check.mjs [videoId]
import { chromium } from '@playwright/test';

const GAME = process.env.GAME_URL ?? 'http://localhost:8788/';
const VID = process.argv[2] ?? 'jNQXAC9IVRw'; // "Me at the zoo" (19 s): short enough to also check the end of the video

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const open = async (path, name) => {
  const ctx = await browser.newContext(process.env.MOBILE ? { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: Number(process.env.DPR ?? 1), isMobile: process.env.MOBILE === 'emu' } : { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (/YouTube|error/i.test(m.text())) console.log(`[${name}] ${m.text()}`); });
  await page.goto(GAME + path);
  await page.waitForFunction(() => !!window.__pbm?.debug, null, { timeout: 60_000 });
  await page.getByText('Đang lên đèn…').waitFor({ state: 'detached', timeout: 60_000 });
  return { page, name };
};
const ytState = (p) => p.page.evaluate(() => {
  const f = document.querySelector('[data-testid="yt-player"] iframe');
  const m = window.__pbm.L().snapshot.music;
  return { iframe: f?.src?.split('?')[0] ?? null, music: { yt: m.yt, seconds: m.seconds } };
});

const A = await open('', 'A');
await A.page.getByRole('button', { name: '🌐 Online · Lounge' }).click();
await A.page.getByTestId('lounge-name').fill('DJ');
await A.page.getByRole('button', { name: /Tạo phòng mới/ }).click();
await A.page.getByTestId('lounge-room-code').waitFor();
const code = await A.page.evaluate(() => window.__pbm.L().snapshot.code);
const B = await open(`?room=${code}`, 'B');
await B.page.getByTestId('lounge-name').fill('Bin');
await B.page.getByRole('button', { name: 'Vào phòng' }).click();
await B.page.getByTestId('lounge-room-code').waitFor();

await B.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
await B.page.getByTestId('yt-input').fill(`https://youtu.be/${VID}`);
await B.page.getByTestId('yt-form').getByRole('button', { name: 'Yêu cầu' }).click();
await B.page.getByTestId('yt-msg').waitFor();
await B.page.waitForTimeout(800);
console.log('oEmbed:', await B.page.getByTestId('yt-msg').textContent());
console.log('queue:', JSON.stringify(await B.page.evaluate(() => window.__pbm.L().snapshot.queue)));
await A.page.getByRole('button', { name: '🎵 Order nhạc' }).click();
await A.page.getByTestId('queue-item').getByRole('button', { name: 'Phát ngay' }).click();

// read the real players' state through the iframe API's own frames
const frameTime = async (p) => {
  const f = p.page.frames().find((fr) => fr.url().includes('youtube-nocookie.com/embed'));
  if (!f) return null;
  return f.evaluate(() => {
    const v = document.querySelector('video');
    return v ? { t: v.currentTime, paused: v.paused, muted: v.muted, vol: v.volume } : null;
  }).catch(() => null);
};
let ok = false;
for (let i = 0; i < 40; i++) {
  await A.page.waitForTimeout(1000);
  const a = await frameTime(A);
  const b = await frameTime(B);
  if (a && b && !a.paused && !b.paused && a.t > 3 && b.t > 3) {
    console.log('A video', a, '\nB video', b, '\ndrift', Math.abs(a.t - b.t).toFixed(2), 's');
    ok = Math.abs(a.t - b.t) < 3.5;
    break;
  }
}
console.log('log:', JSON.stringify(await A.page.evaluate(() => window.__pbm.L().snapshot.log.slice(-6).map((l) => l.text))));
console.log('A', await ytState(A));
console.log('B', await ytState(B));
// wall TV: the same iframe laid over the TV screen once the camera turned to it
const tvCheck = (p) => p.page.evaluate(() => {
  const f = document.querySelector('[data-testid="yt-player"] iframe')?.getBoundingClientRect();
  const v = window.__pbm.tvView;
  return { onTv: window.__pbm.ytView().onTv, iframe: f && [f.left, f.top, f.width, f.height].map(Math.round), tv: [v.left, v.top, v.width, v.height].map(Math.round) };
});
await A.page.waitForTimeout(1500);
const tvA = await tvCheck(A);
console.log('TV (host):', JSON.stringify(tvA));
ok = ok && tvA.onTv && tvA.iframe[3] >= 200;
await A.page.screenshot({ path: `docs/screenshots/yt_tv${process.env.MOBILE ? '_mobile' : ''}.png` });
await A.page.getByTestId('yt-tv').click();
await A.page.waitForTimeout(1500);
console.log('overview (host):', JSON.stringify(await tvCheck(A)));
await A.page.screenshot({ path: `docs/screenshots/yt_lounge_host${process.env.MOBILE ? '_mobile' : ''}.png` });
await B.page.getByRole('button', { name: '🎵 Order nhạc' }).click().catch(() => {});
await B.page.screenshot({ path: `docs/screenshots/yt_lounge_guest${process.env.MOBILE ? '_mobile' : ''}.png` });
const len = (await ytState(B)).music.seconds;
console.log('iframe box:', JSON.stringify(await B.page.evaluate(() => { const f = document.querySelector('[data-testid="yt-player"] iframe'); const r = f.getBoundingClientRect(); return { w: r.width, h: r.height, attrW: f.getAttribute('width'), attrH: f.getAttribute('height'), cls: f.className }; })));
console.log('room length from host player:', len, 's');
ok = ok && len > 0 && len < 600;
if (ok && len < 60) {
  // the video ends on the host's player → the room goes back to the record
  let back = false;
  for (let i = 0; i < len + 20 && !back; i++) {
    await A.page.waitForTimeout(1000);
    back = (await ytState(B)).music.yt === null;
  }
  console.log('back to the record after the video ended:', back);
  ok = back;
}
console.log(ok ? 'LIVE YOUTUBE CHECK: PASS' : 'LIVE YOUTUBE CHECK: FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
