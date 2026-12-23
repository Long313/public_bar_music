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
import { SPOTS, clampToFloor, type LoungeAction, type PlayerState } from './protocol';

export interface Avatar extends CharacterDriver {
  id: string;
  path: { x: number; z: number }[];
  goal: { x: number; z: number };
}

const WALK_SPEED = 1.5;
const DOOR = { inside: { x: 0, z: -0.65 }, outside: { x: 0, z: 0.55 } };
const isInside = (z: number) => z < -0.2;

export const lounge = {
  avatars: new Map<string, Avatar>(),
  bartender: { pos: { x: 2.6, z: -3.6 }, y: groundAt(2.6, -3.6), yaw: 0, clip: 'Idle' as ClipName, mood: 'happy' as const },
  lastTrack: '',
  lastMixRev: -1,
  applyingRemote: false,
  lastSentMix: 0,
  pendingMix: null as MixState | null,
  servedFlash: 0,
  lastServedId: 0,
};

/** Route through the door when going between the shop and the sidewalk (the shop front is glass). */
function route(from: { x: number; z: number }, to: { x: number; z: number }) {
  if (isInside(from.z) === isInside(to.z)) return [to];
  return isInside(from.z) ? [DOOR.inside, DOOR.outside, to] : [DOOR.outside, DOOR.inside, to];
}

function actionClip(a: LoungeAction, drink: boolean): ClipName {
  switch (a) {
    case 'dance': return 'Dance';
    case 'danceB': return 'DanceB';
    case 'cheer': return 'Cheer';
    case 'wave': return 'Wave';
    default: return drink ? 'StandDrink' : 'Idle';
  }
}

export const LoungeSystem = {
  /** Scene + audio setup when entering the lounge (after the server welcomed us). */
  enter() {
    resetSim();
    lounge.avatars.clear();
    lounge.lastTrack = '';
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
    LoungeClient.disconnect();
    lounge.avatars.clear();
  },

  syncMusic() {
    const snap = L().snapshot;
    if (!snap) return;
    const m = snap.music;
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
      stepAvatar(a, p, dt);
    }
    for (const id of [...lounge.avatars.keys()]) if (!seen.has(id)) lounge.avatars.delete(id);
    // bartender NPC
    const making = snap.orders.find((o) => o.state === 'making');
    const lastServed = [...snap.orders].reverse().find((o) => o.state === 'served');
    if (lastServed && lastServed.id !== lounge.lastServedId) {
      if (lounge.lastServedId !== 0) lounge.servedFlash = 1.6;
      lounge.lastServedId = lastServed.id;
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
    a = { id: p.id, pos: { x: p.x, z: p.z }, y: groundAt(p.x, p.z), yaw: 0, clip: 'Idle', mood: 'happy', path: [], goal: { x: p.x, z: p.z } };
    lounge.avatars.set(p.id, a);
  }
  return a;
}

function stepAvatar(a: Avatar, p: PlayerState, dt: number) {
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
  } else {
    a.clip = actionClip(p.action, !!p.drink);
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
