/**
 * Mutable per-frame simulation state (NOT React state).
 * Characters/vehicles read it inside useFrame; systems mutate it; the store only gets
 * coarse updates (counts/versions) so React never re-renders at 60 Hz.
 */
import type { ClipName, Customer, Vec2 } from '../types';
import { analyzeMix, type MixAnalysis } from '../audio/mixMath';
import { presetToMix, PRESET_MAP } from '../audio/presets';

export interface SeatSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  table: number;
}

export interface StaffState {
  id: 'long' | 'kai';
  active: boolean;
  pos: Vec2;
  y: number;
  yaw: number;
  path: Vec2[];
  clip: ClipName;
  station: 'dj' | 'bar' | 'door' | 'away';
  busyUntil: number; // real seconds timestamp
}

// Seats in three.js coordinates (blender x, z -> three x, -y). Mirrors build_environment.py; refined from the GLB at load.
const TABLES = [
  { x: -2.2, z: 2.2 },
  { x: 0.1, z: 2.55 },
  { x: 2.3, z: 2.2 },
  { x: 5.7, z: 2.3 },
];
const SEAT_DEFS: [number, number, number][] = [
  [-2.75, 1.75, 0], [-1.65, 1.75, 0], [-2.2, 2.85, 0],
  [-0.45, 2.1, 1], [0.65, 2.1, 1],
  [1.75, 1.75, 2], [2.85, 1.75, 2], [2.3, 2.85, 2],
  [5.15, 1.9, 3], [6.25, 1.9, 3],
];

export function defaultSeats(): SeatSlot[] {
  return SEAT_DEFS.map(([x, z, t]) => ({ x, y: 0.15, z, table: t, yaw: Math.atan2(TABLES[t].x - x, TABLES[t].z - z) }));
}

export const SPOTS = {
  dj: { x: -0.6, z: -2.3, y: 0.52 },
  bar: { x: 2.6, z: -3.6, y: 0.3 },
  door: { x: 0, z: 0.75, y: 0.15 },
  neighbor: { x: -5.6, z: 1.1, y: 0.15 },
  takeaway: { x: 1.2, z: 4.75, y: 0 },
};

export const tablesPos = TABLES;

export const sim = {
  customers: [] as Customer[],
  uid: 1,
  spawnAcc: 0,
  seats: defaultSeats(),
  spots: SPOTS,
  analysis: analyzeMix(presetToMix(PRESET_MAP.vietnamese_coffee)) as MixAnalysis,
  staff: {
    long: { id: 'long', active: true, pos: { x: SPOTS.dj.x, z: SPOTS.dj.z }, y: 0.3, yaw: 0, path: [], clip: 'Idle', station: 'dj', busyUntil: 0 } as StaffState,
    kai: { id: 'kai', active: false, pos: { x: SPOTS.dj.x, z: SPOTS.dj.z }, y: 0.3, yaw: 0, path: [], clip: 'DJMix', station: 'away', busyUntil: 0 } as StaffState,
  },
  regularsTonight: [] as { id: string; at: number; spawned: boolean }[],
  craftQueue: [] as { uid: number; quality: number; doneAt: number }[],
  realTime: 0,
  doorTarget: 0,
  fanBroken: false,
  speakerGlitch: 0, // real seconds remaining
  minuteAcc: 0,
  storeAcc: 0,
  eventCooldown: {} as Record<string, number>,
  lastEventAt: -999,
  tempVibe: 0,
  tempHeat: 0,
  cutscene: null as null | { kind: string; t: number },
  frameStats: { fps: 0, drawCalls: 0, triangles: 0 },
  motoQueue: [] as { dir: 1 | -1; special?: 'patrol' | 'takeaway'; uid?: number }[],
  /** Debug-only overrides & probes. Nothing in the shipped game writes these (see src/debug). */
  debug: {
    lightPreset: null as number | null,
    staffClip: null as ClipName | null,
    anim: {} as Record<string, { clip: string; time: number; weight: number; pose: number }>,
    /** passers-by currently on the sidewalk: look key ("~umb" / "~hood" in the rain) + clip */
    pedestrians: [] as { key: string; clip: string; x: number }[],
    riders: [] as string[],
  },
};

export function resetSim() {
  sim.customers = [];
  sim.spawnAcc = 0;
  sim.regularsTonight = [];
  sim.craftQueue = [];
  sim.fanBroken = false;
  sim.speakerGlitch = 0;
  sim.tempVibe = 0;
  sim.tempHeat = 0;
  sim.lastEventAt = -999;
  sim.eventCooldown = {};
  sim.motoQueue = [];
  sim.staff.long = { ...sim.staff.long, active: true, pos: { x: SPOTS.dj.x, z: SPOTS.dj.z }, path: [], clip: 'Idle', station: 'dj', busyUntil: 0 };
  sim.staff.kai = { ...sim.staff.kai, active: false, station: 'away', path: [] };
}
