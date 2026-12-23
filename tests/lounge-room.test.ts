import { describe, expect, it } from 'vitest';
import { Room } from '../src/online/room';
import { DRINK_SECONDS, LOUNGE_DRINK_IDS, MAX_PLAYERS, TRACK_IDS, TRACK_SECONDS, WALK_AREAS, clampToFloor } from '../src/online/protocol';
import { PRESETS } from '../src/audio/presets';
import { RECIPES } from '../src/data/menu';
import { CHARACTER_MAP } from '../src/data/characters';
import { LOOK_KEYS } from '../src/online/protocol';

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
    expect(LOOK_KEYS.filter((k) => !k.startsWith('walkin_')).every((k) => !!CHARACTER_MAP[k])).toBe(true);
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
  it('bartender makes drinks one at a time and hands them to the right player', () => {
    const r = room();
    r.handle('a', { t: 'order', drink: 'tra_dao' }, T0);
    r.handle('b', { t: 'order', drink: 'bac_xiu' }, T0);
    expect(r.handle('a', { t: 'order', drink: 'den_da' }, T0 + 2000)).toBe('rate'); // one open order each
    r.tick(T0);
    let s = r.snapshot(T0);
    expect(s.orders.map((o) => o.state)).toEqual(['making', 'queued']);
    r.tick(T0 + DRINK_SECONDS * 1000);
    r.tick(T0 + DRINK_SECONDS * 1000 + 1);
    s = r.snapshot(T0);
    expect(s.players.find((p) => p.id === 'a')!.drink).toBe('tra_dao');
    expect(s.orders.map((o) => o.state)).toEqual(['served', 'making']);
    r.tick(T0 + DRINK_SECONDS * 2000 + 5);
    expect(r.snapshot(T0).players.find((p) => p.id === 'b')!.drink).toBe('bac_xiu');
  });
  it('validates moves, actions, chat (sanitised, rate limited, bubbles expire)', () => {
    const r = room();
    r.handle('a', { t: 'move', x: 99, z: 99 }, T0);
    const p = r.snapshot(T0).players.find((q) => q.id === 'a')!;
    expect(p.x).toBeLessThanOrEqual(4.2);
    expect(r.handle('a', { t: 'action', action: 'hack' as never }, T0)).toBe('bad_msg');
    expect(r.handle('a', { t: 'action', action: 'dance' }, T0)).toBeNull();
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
