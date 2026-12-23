/**
 * Online Lounge — client side simulation: interpolates every avatar toward the server position (walking through
 * the door when crossing the shop front), picks animation clips, drives the bartender NPC, keeps the music in sync
 * with the room and streams the host's mixer to the server.
 */
import type { CharacterDriver } from '../characters/CharacterModel';
import type { ClipName } from '../types';
import type { MixState } from '../audio/presets';
import { AudioEngine } from '../audio/AudioEngine';
import { MixerController } from '../audio/MixerController';
import { G, freshGame, initialSetup, setG, useGame } from '../stores/gameStore';
import { resetSim, sim } from '../gameplay/sim';
import { groundAt } from '../systems/StaffSystem';
import { L, LoungeClient, setL, useLounge } from './loungeStore';
import { ytView } from './ytView';
import { DANCE_CLIPS, HYPE_CLIPS, freestyle } from '../data/dances';
import { LOUNGE_SEATS, SPOTS, WAITER_SPEED, clampToFloor, routeVia, type LoungeAction, type PlayerState } from './protocol';

export interface Avatar extends CharacterDriver {
  id: string;
  path: { x: number; z: number }[];
  goal: { x: number; z: number };
}

const WALK_SPEED = 1.5;

/** The DJ's friends: they hang out inside, by the DJ booth, and dance to whatever the room plays. */
const FRIEND_SPOTS = [
  { x: -1.35, z: -1.62, yaw: 0.15 },
  { x: -2.0, z: -1.9, yaw: 0.35 },
  { x: -2.6, z: -1.55, yaw: 0.55 },
  { x: -1.7, z: -1.38, yaw: -0.3 },
];
/** friends freestyle through every dance move, with the odd cheer / wave thrown in */
const FRIEND_MOVES: readonly ClipName[] = [...DANCE_CLIPS, 'Cheer', 'Wave'];

export const lounge = {
  avatars: new Map<string, Avatar>(),
  bartender: { pos: { x: 2.6, z: -3.6 }, y: groundAt(2.6, -3.6), yaw: 0, clip: 'Idle' as ClipName, mood: 'happy' as const },
  lastTrack: '',
  lastYt: '',
  lastMixRev: -1,
  applyingRemote: false,
  lastSentMix: 0,
  pendingMix: null as MixState | null,
  servedFlash: 0,
  lastServedId: 0,
  /** Tú, the waiter: follows the room's authoritative position */
  waiter: { pos: { x: 1.25, z: -2.3 }, y: groundAt(1.25, -2.3), yaw: 0, clip: 'Idle' as ClipName, mood: 'happy' as const },
  friends: FRIEND_SPOTS.map((f) => ({ pos: { x: f.x, z: f.z }, y: groundAt(f.x, f.z), yaw: f.yaw, clip: 'Dance' as ClipName, mood: 'happy' as const })),
  /** players already in the room when we arrived are placed directly; later ones walk in from the street */
  settled: false,
};

const route = routeVia;

/** single-move actions → clip */
export const MOVE_CLIPS: Partial<Record<LoungeAction, ClipName>> = {
  sway: 'DanceSway', twist: 'DanceTwist', point: 'DancePoint', robot: 'DanceRobot', clap: 'DanceClap', run: 'DanceRun',
};

/** `now` is the room clock: freestylers switch move on the same beat on every screen. */
export function actionClip(a: LoungeAction, drink: boolean, seed = '', now = 0): ClipName {
  const move = MOVE_CLIPS[a];
  if (move) return move;
  switch (a) {
    case 'dance': return freestyle(seed, now);
    case 'danceB': return freestyle(seed, now, HYPE_CLIPS);
    case 'cheer': return 'Cheer';
    case 'wave': return 'Wave';
    case 'sit': return 'Idle';
    default: return drink ? 'StandDrink' : 'Idle';
  }
}

export const LoungeSystem = {
  /** Scene + audio setup when entering the lounge (after the server welcomed us). */
  enter() {
    resetSim();
    lounge.avatars.clear();
    lounge.settled = false;
    lounge.lastTrack = '';
    lounge.lastYt = '';
    lounge.lastMixRev = -1;
    setG({
      ...freshGame(7), // no upgrades / rain / economy from a single-player save leak into the shared room
      phase: 'online', minute: 190, panel: null, paused: false, speed: 1, activeDialogue: null, activeEvent: null, focus: { kind: 'overview' },
      setup: { ...initialSetup(), doorOpen: 1, neon: true, fans: true, speakers: true, disco: true, record: 'midnight_lofi' },
      customersVersion: G().customersVersion + 1,
    });
    sim.doorTarget = 1;
    AudioEngine.setEnvironment({ speakers: true, fans: true, outage: false });
    this.syncMusic();
  },

  leave() {
    AudioEngine.setExternalMusic(false);
    LoungeClient.disconnect();
    lounge.avatars.clear();
  },

  syncMusic() {
    const snap = L().snapshot;
    if (!snap) return;
    const m = snap.music;
    // a YouTube request plays in the embedded player: the generated record goes quiet meanwhile
    AudioEngine.setExternalMusic(!!m.yt);
    // a new YouTube request: turn to the wall TV (once per video; the player can go back with "Toàn cảnh" / Esc)
    const ytId = m.yt?.id ?? '';
    if (ytId !== lounge.lastYt) {
      if (ytId && !ytView().off && !G().panel) {
        setG({ focus: { kind: 'tv' } });
        if (L().panel === 'music') setL({ panel: null }); // the request was just sent from there
      }
      else if (!ytId && G().focus.kind === 'tv') setG({ focus: { kind: 'overview' } });
      lounge.lastYt = ytId;
    }
    const changedTrack = m.track !== lounge.lastTrack;
    const changedMix = m.mixRev !== lounge.lastMixRev;
    if (!changedTrack && !changedMix) return;
    const host = snap.players.find((p) => p.id === L().you)?.host ?? false;
    lounge.applyingRemote = true;
    if (changedTrack) MixerController.applyPreset(m.track, false);
    // the host is the source of the mix: only listeners apply it
    if (m.mix && !host && changedMix) {
      setG({ mix: m.mix as MixState });
      AudioEngine.setMix(m.mix as MixState, 0.6);
    }
    lounge.applyingRemote = false;
    lounge.lastTrack = m.track;
    lounge.lastMixRev = m.mixRev;
  },

  frameTick(dt: number) {
    const st = L();
    const snap = st.snapshot;
    if (!snap) return;
    this.syncMusic();
    // flush the host's mixer at most 4×/s
    if (lounge.pendingMix && performance.now() - lounge.lastSentMix > 250) {
      LoungeClient.send({ t: 'host_mix', mix: lounge.pendingMix });
      lounge.pendingMix = null;
      lounge.lastSentMix = performance.now();
    }
    const seen = new Set<string>();
    for (const p of snap.players) {
      seen.add(p.id);
      const a = ensureAvatar(p);
      if (Math.abs(a.goal.x - p.x) > 0.01 || Math.abs(a.goal.z - p.z) > 0.01) {
        a.goal = { x: p.x, z: p.z };
        a.path = route(a.pos, a.goal);
      }
      stepAvatar(a, p, dt, Date.now() + st.offset);
    }
    for (const id of [...lounge.avatars.keys()]) if (!seen.has(id)) lounge.avatars.delete(id);
    lounge.settled = true;
    stepWaiter(snap.waiter, snap.players, dt);
    stepFriends(st.offset);
    // bartender NPC
    const making = snap.orders.find((o) => o.state === 'making');
    // Vy waves Tú over when a drink is ready on the counter
    const lastReady = [...snap.orders].reverse().find((o) => o.state !== 'queued' && o.state !== 'making');
    if (lastReady && lastReady.id !== lounge.lastServedId) {
      if (lounge.lastServedId !== 0 && lastReady.state === 'ready') lounge.servedFlash = 1.6;
      lounge.lastServedId = lastReady.id;
    }
    lounge.servedFlash = Math.max(0, lounge.servedFlash - dt);
    const b = lounge.bartender;
    b.clip = lounge.servedFlash > 0 ? 'Wave' : making ? (making.id % 2 ? 'ShakeDrink' : 'PourDrink') : 'Idle';
    sim.realTime += dt;
  },

  /** Local player input: walk to a floor point (the server clamps it too). */
  walkTo(x: number, z: number) {
    const p = clampToFloor(x, z);
    LoungeClient.send({ t: 'move', x: p.x, z: p.z });
    LoungeClient.send({ t: 'action', action: 'idle' });
  },
  goSpot(spot: keyof typeof SPOTS) {
    const s = SPOTS[spot];
    this.walkTo(s.x + (Math.random() - 0.5) * 0.8, s.z + (Math.random() - 0.5) * 0.4);
  },
  act(action: LoungeAction) {
    LoungeClient.send({ t: 'action', action });
  },
};

export function ensureAvatar(p: PlayerState): Avatar {
  let a = lounge.avatars.get(p.id);
  if (!a) {
    // a guest who joins while we are here walks in from the street, like everybody else
    const start = lounge.settled ? { x: p.x + (p.x >= 0 ? 1.5 : -1.5), z: 3.7 } : { x: p.x, z: p.z };
    a = { id: p.id, pos: start, y: groundAt(start.x, start.z), yaw: Math.PI, clip: 'Idle', mood: 'happy', path: [], goal: { x: start.x, z: start.z } };
    lounge.avatars.set(p.id, a);
  }
  return a;
}

function turnTo(d: { yaw: number }, want: number, dt: number) {
  let diff = want - d.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  d.yaw += diff * Math.min(1, dt * 6);
}

/** Tú follows the room's position (10 Hz) smoothly; tray in hand while carrying, a little bow when handing over. */
function stepWaiter(target: { x: number; z: number; carrying: number | null; to: string | null } | undefined, players: PlayerState[], dt: number) {
  if (!target) return;
  const w = lounge.waiter;
  const dx = target.x - w.pos.x;
  const dz = target.z - w.pos.z;
  const d = Math.hypot(dx, dz);
  const moving = d > 0.04;
  if (d > 3) w.pos = { x: target.x, z: target.z };
  else if (moving) {
    const step = Math.min(d, WAITER_SPEED * 1.25 * dt);
    w.pos = { x: w.pos.x + (dx / d) * step, z: w.pos.z + (dz / d) * step };
    turnTo(w, Math.atan2(dx, dz), dt);
  }
  const guest = target.to ? lounge.avatars.get(target.to) ?? players.find((p) => p.id === target.to) : null;
  if (!moving && guest) {
    const gp = 'pos' in guest ? guest.pos : { x: guest.x, z: guest.z };
    turnTo(w, Math.atan2(gp.x - w.pos.x, gp.z - w.pos.z), dt);
  } else if (!moving && !target.to) turnTo(w, Math.PI, dt); // waiting at the counter, facing the room
  w.clip = target.carrying !== null ? (moving ? 'CarryTray' : 'HoldTray') : moving ? 'Walk' : 'Idle';
  w.y = groundAt(w.pos.x, w.pos.z);
}

/** Friends change moves every few bars — the same on every screen (clock of the room). */
function stepFriends(offset: number) {
  const now = Date.now() + offset;
  lounge.friends.forEach((f, i) => {
    f.clip = freestyle(`friend${i}`, now + i * 1000, FRIEND_MOVES);
  });
}

function stepAvatar(a: Avatar, p: PlayerState, dt: number, now: number) {
  const next = a.path[0];
  if (next) {
    const dx = next.x - a.pos.x;
    const dz = next.z - a.pos.z;
    const d = Math.hypot(dx, dz);
    const step = WALK_SPEED * dt;
    if (d <= step) {
      a.pos = { ...next };
      a.path.shift();
    } else {
      a.pos = { x: a.pos.x + (dx / d) * step, z: a.pos.z + (dz / d) * step };
      a.yaw = Math.atan2(dx, dz);
    }
    a.clip = 'Walk';
  } else if (p.seat >= 0 && LOUNGE_SEATS[p.seat]) {
    const st = LOUNGE_SEATS[p.seat];
    a.pos = { x: st.x, z: st.z };
    a.yaw = st.yaw;
    a.clip = p.drink ? 'DrinkCoffee' : 'SitIdle';
  } else {
    a.clip = actionClip(p.action, !!p.drink, p.id, now);
    // face the street (camera) when standing still, except at the bar where guests face the counter
    const atBar = a.pos.z < -1.3;
    const want = atBar ? Math.PI : 0;
    let d = want - a.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    a.yaw += d * Math.min(1, dt * 6);
  }
  a.y = groundAt(a.pos.x, a.pos.z);
}

// host: stream mixer edits made in the Mixer panel
useGame.subscribe((s, prev) => {
  if (s.phase !== 'online' || s.mix === prev.mix || lounge.applyingRemote) return;
  const ls = useLounge.getState();
  const host = ls.snapshot?.players.find((p) => p.id === ls.you)?.host;
  if (host) lounge.pendingMix = s.mix;
});

// connection lost while in the lounge → stay on screen with an error banner (LoungeHUD offers to leave)
useLounge.subscribe((s, prev) => {
  if (prev.status === 'online' && s.status !== 'online' && G().phase === 'online') setL({ panel: null });
});
