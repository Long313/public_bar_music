import type { Vec2 } from '../types';
import { sim, SPOTS, tablesPos, type StaffState } from '../gameplay/sim';
import { G, setG } from '../stores/gameStore';
import { moveAlong } from './CustomerSystem';
import { RECIPE_MAP } from '../data/menu';
import { weekdayOf } from '../data/world';

const INSIDE_PATH: Record<string, Vec2[]> = {
  // x = 0.6 keeps clear of the ice cooler (x 0.87–1.42) at the end of the bar
  'dj>bar': [{ x: 0.6, z: -2.45 }, { x: 0.6, z: -3.9 }, { x: SPOTS.bar.x, z: SPOTS.bar.z }],
  'bar>dj': [{ x: 0.6, z: -3.9 }, { x: 0.6, z: -2.45 }, { x: SPOTS.dj.x, z: SPOTS.dj.z }],
};

const cleanQueue: number[] = [];
let cleanTimer = 0;
let cleaningSeat = -1;

/**
 * Floor height for the staff: DJ riser 0.52, shop floor 0.3, sidewalk 0.15, road 0.
 * The chibi characters are ~1.3 m tall, so behind the DJ booth and the bar counter (where their feet are hidden)
 * they stand on an invisible step: hands reach the decks / counter top and the upper body shows above it.
 */
export function groundAt(x: number, z: number): number {
  const ramp = (v: number) => Math.min(1, Math.max(0, v));
  if (x > -1.6 && x < 0.4 && z < -2.0 && z > -2.85) return 0.52 + 0.26 * ramp((0.4 - x) / 0.3) * ramp((-2.0 - z) / 0.15);
  if (x > 1.2 && x < 4.0 && z < -3.3) return 0.3 + 0.32 * ramp((-3.3 - z) / 0.2) * ramp(Math.min(x - 1.2, 4.0 - x) / 0.3);
  if (z < -0.3) return 0.3;
  return z < 4.1 ? 0.15 : 0;
}

function setPath(st: StaffState, path: Vec2[]) {
  st.path = path.map((p) => ({ ...p }));
}

export const StaffSystem = {
  reset() {
    cleanQueue.length = 0;
    cleanTimer = 0;
    cleaningSeat = -1;
  },

  queueClean(seat: number) {
    if (!cleanQueue.includes(seat) && cleaningSeat !== seat) cleanQueue.push(seat);
  },

  isCleaning(seat: number) {
    return cleaningSeat === seat || cleanQueue.includes(seat);
  },

  frameTick(dt: number, speed: number) {
    const s = G();
    const long = sim.staff.long;
    const kai = sim.staff.kai;
    const step = 0.9 * dt * speed;

    // --- Kai (guest DJ on Fridays)
    if (s.guestDJ === 'kai' && weekdayOf(s.day) === 4) {
      if (!kai.active && s.minute >= Math.max(40, kai.busyUntil) && s.minute < 320 && !s.closing) {
        kai.active = true;
        kai.station = 'away';
        kai.pos = { x: -14, z: 4.7 };
        kai.y = 0;
        setPath(kai, [{ x: 0, z: 4.7 }, { x: 0, z: 0.9 }, { x: 0.0, z: -0.7 }, { x: 1.0, z: -1.0 }, { x: 1.0, z: -2.45 }, { x: SPOTS.dj.x, z: SPOTS.dj.z }]);
      }
      if (kai.active) {
        if (kai.path.length) {
          moveAlong(kai, step);
          kai.clip = 'Walk';
          if (!kai.path.length) {
            kai.station = 'dj';
            kai.yaw = 0;
            setG((st) => ({ customersVersion: st.customersVersion + 1 }));
          }
        } else if (kai.station === 'dj') {
          kai.yaw = 0;
          kai.clip = s.setup.speakers ? (Math.floor(sim.realTime / 6) % 3 === 0 ? 'DJHeadphone' : Math.floor(sim.realTime / 6) % 3 === 1 ? 'DJTurnKnob' : 'DJMix') : 'Idle';
          if (s.closing || s.minute >= 325) {
            kai.station = 'away';
            setPath(kai, [{ x: 1.0, z: -2.45 }, { x: 1.0, z: -1.0 }, { x: 0, z: -0.7 }, { x: 0, z: 0.9 }, { x: 0, z: 4.7 }, { x: 16, z: 4.7 }]);
          }
        } else if (kai.station === 'away' && !kai.path.length) {
          kai.active = false;
        }
        const groundY = groundAt(kai.pos.x, kai.pos.z);
        kai.y += (groundY - kai.y) * Math.min(1, dt * 10);
      }
    }

    // --- Long (owner)
    const djTaken = kai.active && kai.station === 'dj';
    const wantBar = sim.craftQueue.length > 0 || s.panel === 'bar' || djTaken;
    if (long.path.length) {
      moveAlong(long, step);
      long.clip = 'Walk';
      if (!long.path.length) {
        if (cleaningSeat >= 0) {
          const tb = tablesPos[sim.seats[cleaningSeat].table];
          long.yaw = Math.atan2(tb.x - long.pos.x, tb.z - long.pos.z);
        } else long.yaw = 0;
      }
    } else if (cleaningSeat >= 0) {
      cleanTimer -= dt * speed;
      long.clip = 'CleanTable';
      if (cleanTimer <= 0) {
        setG((st) => ({ dirtyTables: st.dirtyTables.filter((x) => x !== cleaningSeat), energy: Math.max(0, st.energy - 2) }));
        cleaningSeat = -1;
        long.station = 'away';
        setPath(long, [{ x: long.pos.x, z: 3.3 }, { x: 0.3, z: 1.0 }, { x: 0.3, z: -0.8 }, { x: 1.0, z: -1.1 }, { x: 1.0, z: -2.45 }, { x: SPOTS.dj.x, z: SPOTS.dj.z }]);
      }
    } else if (!cleanQueue.length && s.dirtyTables.length && sim.craftQueue.length === 0 && long.station === 'dj' && s.panel !== 'bar' && Math.random() < dt * speed * 0.04) {
      // when idle, Long eventually tidies up by himself (the player can still send him earlier)
      cleanQueue.push(s.dirtyTables[0]);
    } else if (cleanQueue.length && sim.craftQueue.length === 0) {
      const seat = cleanQueue.shift()!;
      const st = sim.seats[seat];
      cleaningSeat = seat;
      cleanTimer = 2.6;
      const from = long.station === 'bar' ? [{ x: 0.6, z: -3.9 }, { x: 0.6, z: -2.45 }] : [{ x: 0.6, z: -2.45 }];
      const approachZ = st.z + (st.z > 2.5 ? 0.42 : -0.42);
      setPath(long, [...from, { x: 1.0, z: -1.1 }, { x: 0.3, z: -0.8 }, { x: 0.3, z: 1.0 }, { x: st.x, z: 3.3 }, { x: st.x, z: approachZ }]);
      long.station = 'away';
    } else if (wantBar && long.station === 'dj') {
      long.station = 'bar';
      setPath(long, INSIDE_PATH['dj>bar']);
    } else if (!wantBar && long.station === 'bar') {
      long.station = 'dj';
      setPath(long, INSIDE_PATH['bar>dj']);
    } else if (long.station === 'away' && !long.path.length && cleaningSeat < 0) {
      long.station = 'dj';
    } else {
      // idle at a station
      long.yaw = 0;
      if (long.station === 'bar') {
        const job = sim.craftQueue[0];
        const t = job ? s.orders.find((o) => o.uid === job.uid) : undefined;
        long.clip = t ? (RECIPE_MAP[t.drink].mix === 'shake' ? 'ShakeDrink' : 'PourDrink') : s.panel === 'bar' ? 'PourDrink' : 'Idle';
      } else if (long.station === 'dj') {
        const phase = Math.floor(sim.realTime / 7) % 4;
        long.clip = s.setup.speakers && !s.outage ? (['DJMix', 'DJTurnKnob', 'DJMix', 'DJHeadphone'] as const)[phase] : 'Idle';
      }
    }
    const gy = groundAt(long.pos.x, long.pos.z);
    long.y += (gy - long.y) * Math.min(1, dt * 10);
    // debug animation viewer (never set in production)
    if (sim.debug.staffClip) {
      long.clip = sim.debug.staffClip;
      if (kai.active) kai.clip = sim.debug.staffClip;
    }
  },
};
