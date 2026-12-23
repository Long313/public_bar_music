import { describe, expect, it } from 'vitest';
import { Room } from '../src/online/room';
import { DRINK_SECONDS, LOUNGE_DRINK_IDS, MAX_PLAYERS, TRACK_IDS, TRACK_SECONDS, WALK_AREAS, YT_MAX_SECONDS, clampToFloor, parseYouTubeId } from '../src/online/protocol';
import { PRESETS } from '../src/audio/presets';
import { RECIPES } from '../src/data/menu';
import { CHARACTER_MAP } from '../src/data/characters';
import { LOUNGE_SEATS, WAITER_HOME, isLook } from '../src/online/protocol';
import { defaultSeats } from '../src/gameplay/sim';
import { guestAppearance } from '../src/data/characters';

const T0 = 1_000_000;

function room() {
  const r = new Room('ABCD', T0);
  expect(r.join('a', 'An', 'linh', T0)).toBeNull();
  expect(r.join('b', 'Bình', 'nam', T0 + 1)).toBeNull();
  expect(r.join('c', 'Chi', 'an', T0 + 2)).toBeNull();
  return r;
}

describe('Online lounge protocol data', () => {
  it('tracks, drinks and looks match the game data', () => {
    expect(TRACK_IDS.every((id) => PRESETS.some((p) => p.id === id))).toBe(true);
    expect(LOUNGE_DRINK_IDS.every((id) => RECIPES.some((r) => r.id === id))).toBe(true);
    expect(defaultSeats().slice(0, LOUNGE_SEATS.length).map((s) => [s.x, s.z, +s.yaw.toFixed(4)])).toEqual(LOUNGE_SEATS.map((s) => [s.x, s.z, +s.yaw.toFixed(4)]));
    expect(CHARACTER_MAP.long).toBeTruthy();
  });
  it('clamps positions onto the walkable floor', () => {
    const p = clampToFloor(50, -50);
    expect(WALK_AREAS.some((a) => p.x >= a.x0 && p.x <= a.x1 && p.z >= a.z0 && p.z <= a.z1)).toBe(true);
    expect(clampToFloor(NaN, 1)).toEqual({ x: 0, z: -0.8 });
  });
});

describe('Lounge room', () => {
  it('first player is host; host passes to the oldest remaining player', () => {
    const r = room();
    const s = r.snapshot(T0);
    expect(s.players.find((p) => p.id === 'a')!.host).toBe(true);
    r.leave('a', T0 + 10);
    expect(r.snapshot(T0).players.find((p) => p.id === 'b')!.host).toBe(true);
  });
  it('rejects bad names and full rooms', () => {
    const r = new Room('WXYZ', T0);
    expect(r.join('x', '   ', 'linh', T0)).toBe('bad_name');
    for (let i = 0; i < MAX_PLAYERS; i++) expect(r.join(`p${i}`, `P${i}`, 'nam', T0)).toBeNull();
    expect(r.join('late', 'Late', 'nam', T0)).toBe('full');
  });
  it('song requests: one per player, duplicates become votes, most voted plays next', () => {
    const r = room();
    expect(r.handle('a', { t: 'request', track: 'broken_radio' }, T0)).toBeNull();
    expect(r.handle('a', { t: 'request', track: 'friday_night' }, T0 + 5000)).toBe('rate'); // already has an open request
    expect(r.handle('b', { t: 'request', track: 'friday_night' }, T0)).toBeNull();
    expect(r.handle('c', { t: 'request', track: 'friday_night' }, T0)).toBeNull(); // joins b's request as a vote
    expect(r.snapshot(T0).queue[0]).toMatchObject({ track: 'friday_night', votes: ['b', 'c'] });
    r.tick(T0 + TRACK_SECONDS * 1000);
    const s = r.snapshot(T0);
    expect(s.music.track).toBe('friday_night');
    expect(s.music.requestedBy).toBe('Bình');
    expect(s.queue.map((q) => q.track)).toEqual(['broken_radio']);
  });
  it('votes toggle, only the host can play / skip / push the mix', () => {
    const r = room();
    r.handle('b', { t: 'request', track: 'rainy_sidewalk' }, T0);
    const id = r.snapshot(T0).queue[0].id;
    r.handle('c', { t: 'vote', id }, T0);
    expect(r.snapshot(T0).queue[0].votes).toEqual(['b', 'c']);
    r.handle('c', { t: 'vote', id }, T0);
    expect(r.snapshot(T0).queue[0].votes).toEqual(['b']);
    expect(r.handle('b', { t: 'host_play', id }, T0)).toBe('bad_msg');
    expect(r.handle('b', { t: 'host_mix', mix: { a: 1 } }, T0)).toBe('bad_msg');
    expect(r.handle('a', { t: 'host_play', id }, T0)).toBeNull();
    expect(r.snapshot(T0).music.track).toBe('rainy_sidewalk');
    expect(r.handle('a', { t: 'host_mix', mix: { master: { bpm: 90 } } }, T0)).toBeNull();
    expect(r.snapshot(T0).music.mix).toEqual({ master: { bpm: 90 } });
    expect(r.handle('a', { t: 'host_mix', mix: 'x'.repeat(7000) }, T0)).toBe('bad_msg');
    expect(r.handle('b', { t: 'host_track', track: 'frequency_zero' }, T0)).toBe('bad_msg');
    expect(r.handle('a', { t: 'host_track', track: 'frequency_zero' }, T0)).toBeNull();
    expect(r.snapshot(T0).music.track).toBe('frequency_zero');
    r.handle('a', { t: 'host_skip' }, T0 + 1);
    expect(r.snapshot(T0).music.track).not.toBe('rainy_sidewalk');
  });
  it('Vy makes drinks one at a time, Tú walks each one to the right guest (even after they moved)', () => {
    const r = room();
    r.handle('a', { t: 'order', drink: 'tra_dao' }, T0);
    r.handle('b', { t: 'order', drink: 'bac_xiu' }, T0);
    expect(r.handle('a', { t: 'order', drink: 'den_da' }, T0 + 2000)).toBe('rate'); // one open order each
    r.tick(T0);
    let s = r.snapshot(T0);
    expect(s.orders.map((o) => o.state)).toEqual(['making', 'queued']);
    expect(s.waiter).toMatchObject({ x: WAITER_HOME.x, z: WAITER_HOME.z, carrying: null });
    let t = T0;
    const run = (ms: number, stop?: () => boolean) => {
      for (const end = t + ms; t < end && !stop?.(); ) r.tick((t += 100));
    };
    run(DRINK_SECONDS * 1000 + 200);
    s = r.snapshot(t);
    expect(s.orders[0].state).toBe('delivering'); // ready → picked up at once
    expect(s.waiter.carrying).toBe(s.orders[0].id);
    expect(s.waiter.to).toBe('a');
    expect(s.players.find((p) => p.id === 'a')!.drink).toBeNull(); // not in hand before Tú arrives
    // a walks to the far end of the sidewalk: the waiter follows, through the door
    r.handle('a', { t: 'move', x: 2.8, z: 1.4 }, t);
    let minZ = 9;
    let maxZ = -9;
    run(15000, () => {
      const w = r.snapshot(t).waiter;
      minZ = Math.min(minZ, w.z);
      maxZ = Math.max(maxZ, w.z);
      return r.snapshot(t).players.find((p) => p.id === 'a')!.drink !== null;
    });
    s = r.snapshot(t);
    expect(s.players.find((p) => p.id === 'a')!.drink).toBe('tra_dao');
    expect(Math.hypot(s.waiter.x - 2.8, s.waiter.z - 1.4)).toBeLessThan(0.9);
    expect(maxZ).toBeGreaterThan(0.5); // went outside
    expect(s.log.some((l) => l.text.includes('Tú: Trà đào của An'))).toBe(true);
    // second drink is delivered after Tú gets back to the counter
    run(30000, () => r.snapshot(t).players.find((p) => p.id === 'b')!.drink !== null);
    expect(r.snapshot(t).players.find((p) => p.id === 'b')!.drink).toBe('bac_xiu');
    run(20000, () => r.snapshot(t).waiter.carrying === null && Math.hypot(r.snapshot(t).waiter.x - WAITER_HOME.x, r.snapshot(t).waiter.z - WAITER_HOME.z) < 0.05);
    expect(r.snapshot(t).waiter).toMatchObject({ x: WAITER_HOME.x, z: WAITER_HOME.z, carrying: null, to: null });
    void minZ;
  });
  it('a guest who leaves while their drink is on the tray: Tú goes back', () => {
    const r = room();
    r.handle('c', { t: 'order', drink: 'sua_da' }, T0);
    let t = T0;
    for (let i = 0; i < (DRINK_SECONDS + 1) * 10; i++) r.tick((t += 100));
    expect(r.snapshot(t).waiter.carrying).not.toBeNull();
    r.leave('c', t);
    for (let i = 0; i < 100; i++) r.tick((t += 100));
    expect(r.snapshot(t).waiter).toMatchObject({ carrying: null, x: WAITER_HOME.x, z: WAITER_HOME.z });
  });
  it('every guest is a different character, arriving from the street; stools can be taken', () => {
    const r = new Room('LOOK', T0);
    r.join('a', 'An', 'g:abc', T0);
    r.join('b', 'Bình', 'g:abc', T0); // same seed → bumped
    r.join('c', 'Chi', 'linh', T0); // legacy preset key → own seed
    const ps = r.snapshot(T0).players;
    expect(new Set(ps.map((p) => p.look)).size).toBe(3);
    expect(ps.every((p) => isLook(p.look))).toBe(true);
    expect(ps.every((p) => p.z > 0.5)).toBe(true); // on the sidewalk, not inside like staff
    for (const p of ps) {
      const a = guestAppearance(p.look.slice(2));
      expect(a.acc?.some((n) => n.startsWith('Acc_Apron') || n === 'Acc_Tie' || n === 'Acc_Collar')).toBe(false);
    }
    // sit: nearest free stool; two guests never share one; moving stands up
    expect(r.handle('a', { t: 'action', action: 'sit' }, T0)).toBeNull();
    expect(r.handle('b', { t: 'action', action: 'sit' }, T0)).toBeNull();
    let s = r.snapshot(T0);
    const sa = s.players.find((p) => p.id === 'a')!;
    const sb = s.players.find((p) => p.id === 'b')!;
    expect(sa.seat).toBeGreaterThanOrEqual(0);
    expect(sb.seat).not.toBe(sa.seat);
    expect({ x: sa.x, z: sa.z }).toEqual({ x: LOUNGE_SEATS[sa.seat].x, z: LOUNGE_SEATS[sa.seat].z });
    r.handle('a', { t: 'action', action: 'dance' }, T0);
    s = r.snapshot(T0);
    expect(s.players.find((p) => p.id === 'a')).toMatchObject({ seat: -1, action: 'dance' });
    r.handle('b', { t: 'move', x: 0, z: 1 }, T0);
    expect(r.snapshot(T0).players.find((p) => p.id === 'b')).toMatchObject({ seat: -1, action: 'idle' });
  });
  it('validates moves, actions, chat (sanitised, rate limited, bubbles expire)', () => {
    const r = room();
    r.handle('a', { t: 'move', x: 99, z: 99 }, T0);
    const p = r.snapshot(T0).players.find((q) => q.id === 'a')!;
    expect(p.x).toBeLessThanOrEqual(4.2);
    expect(r.handle('a', { t: 'action', action: 'hack' as never }, T0)).toBe('bad_msg');
    expect(r.handle('a', { t: 'action', action: 'dance' }, T0)).toBeNull();
    for (const action of ['sway', 'twist', 'point', 'robot', 'clap', 'run'] as const) {
      expect(r.handle('a', { t: 'action', action }, T0)).toBeNull();
      expect(r.snapshot(T0).players.find((q) => q.id === 'a')!.action).toBe(action);
    }
    expect(r.handle('a', { t: 'chat', text: '  xin\u0000chào   cả nhà  ' }, T0)).toBeNull();
    expect(r.snapshot(T0).players.find((q) => q.id === 'a')!.chat!.text).toBe('xin chào cả nhà');
    expect(r.handle('a', { t: 'chat', text: 'spam' }, T0 + 100)).toBe('rate');
    r.tick(T0 + 7000);
    expect(r.snapshot(T0).players.find((q) => q.id === 'a')!.chat).toBeNull();
  });
  it('a leaving player takes their requests, votes and orders with them', () => {
    const r = room();
    r.handle('b', { t: 'request', track: 'underground_bass' }, T0);
    r.handle('a', { t: 'vote', id: r.snapshot(T0).queue[0].id }, T0);
    r.handle('c', { t: 'request', track: 'vietnamese_coffee' }, T0);
    r.handle('c', { t: 'order', drink: 'sua_da' }, T0);
    r.leave('c', T0);
    const s = r.snapshot(T0);
    expect(s.queue.map((q) => q.track)).toEqual(['underground_bass']);
    expect(s.orders).toHaveLength(0);
    r.leave('a', T0);
    expect(r.snapshot(T0).queue[0].votes).toEqual(['b']);
  });
});

describe('YouTube requests', () => {
  it('parses YouTube links and bare ids, rejects everything else', () => {
    const id = 'jfKfPfyJRdk';
    for (const s of [id, `https://www.youtube.com/watch?v=${id}&t=10s`, `youtube.com/watch?list=x&v=${id}`, `https://youtu.be/${id}?si=abc`,
      `https://m.youtube.com/watch?v=${id}`, `https://music.youtube.com/watch?v=${id}`, `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/live/${id}`, `  ${id}  `]) expect(parseYouTubeId(s)).toBe(id);
    for (const s of ['', 'hello', 'https://vimeo.com/123', `https://evil.com/watch?v=${id}`, 'https://youtu.be/short', `https://www.youtube.com/watch?v=${id}x`, 42, null])
      expect(parseYouTubeId(s)).toBeNull();
  });
  it('queues a video, plays it, takes the host player length, returns to the record when it ends', () => {
    const r = room();
    expect(r.handle('b', { t: 'request_yt', id: 'not valid!!', title: 'x' }, T0)).toBe('bad_msg');
    expect(r.handle('b', { t: 'request_yt', id: 'jfKfPfyJRdk', title: '  lofi\u0000 hip hop ' }, T0)).toBeNull();
    expect(r.handle('c', { t: 'request_yt', id: 'jfKfPfyJRdk', title: 'other' }, T0)).toBeNull(); // same video → vote
    const q = r.snapshot(T0).queue;
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ track: null, yt: { id: 'jfKfPfyJRdk', title: 'lofi hip hop' }, votes: ['b', 'c'] });
    expect(r.handle('b', { t: 'host_play', id: q[0].id }, T0)).toBe('bad_msg');
    r.handle('a', { t: 'host_play', id: q[0].id }, T0 + 10);
    let m = r.snapshot(T0).music;
    expect(m.yt?.id).toBe('jfKfPfyJRdk');
    expect(m.track).toBe('midnight_lofi'); // the record stays on the turntable
    expect(m.seconds).toBe(YT_MAX_SECONDS);
    // only the host's player reports; reports about another video are ignored
    expect(r.handle('b', { t: 'host_yt', id: 'jfKfPfyJRdk', seconds: 1 }, T0)).toBe('bad_msg');
    r.handle('a', { t: 'host_yt', id: 'AAAAAAAAAAA', seconds: 5 }, T0);
    r.handle('a', { t: 'host_yt', id: 'jfKfPfyJRdk', seconds: 61.2, title: 'ignored, title known' }, T0);
    m = r.snapshot(T0).music;
    expect(m.seconds).toBe(62);
    expect(m.yt?.title).toBe('lofi hip hop');
    r.tick(T0 + 10 + 62_000); // within the grace period
    expect(r.snapshot(T0).music.yt).not.toBeNull();
    r.handle('a', { t: 'host_yt', id: 'jfKfPfyJRdk', ended: true }, T0 + 63_000);
    m = r.snapshot(T0).music;
    expect(m.yt).toBeNull();
    expect(m.track).toBe('midnight_lofi');
    expect(m.seconds).toBe(TRACK_SECONDS);
  });
  it('falls back without the host: cap + grace, embed errors skip, missing titles use the player title', () => {
    const r = room();
    r.handle('a', { t: 'host_yt_play', id: 'jfKfPfyJRdk', title: '' }, T0);
    expect(r.snapshot(T0).music.yt).toEqual({ id: 'jfKfPfyJRdk', title: 'Video YouTube jfKfPfyJRdk' });
    r.handle('a', { t: 'host_yt', id: 'jfKfPfyJRdk', seconds: 99999, title: 'Real title' }, T0);
    expect(r.snapshot(T0).music).toMatchObject({ seconds: YT_MAX_SECONDS, yt: { title: 'Real title' } });
    r.tick(T0 + YT_MAX_SECONDS * 1000 + 9000);
    expect(r.snapshot(T0).music.yt).toBeNull();
    // embedding disabled → next request plays
    r.handle('b', { t: 'request_yt', id: 'BBBBBBBBBBB', title: 'B' }, T0 + 1e6);
    r.handle('c', { t: 'request', track: 'friday_night' }, T0 + 1e6);
    r.handle('a', { t: 'host_yt_play', id: 'CCCCCCCCCCC', title: 'C' }, T0 + 1e6);
    r.handle('a', { t: 'host_yt', id: 'CCCCCCCCCCC', error: true }, T0 + 1e6 + 1);
    expect(r.snapshot(T0).music.yt?.id).toBe('BBBBBBBBBBB');
    expect(r.snapshot(T0).log.some((l) => l.text.includes('không cho phát nhúng'))).toBe(true);
    // host skip with a video playing → next request (a record) replaces it
    r.handle('a', { t: 'host_skip' }, T0 + 1e6 + 2);
    expect(r.snapshot(T0).music).toMatchObject({ yt: null, track: 'friday_night', requestedBy: 'Chi' });
  });
});
