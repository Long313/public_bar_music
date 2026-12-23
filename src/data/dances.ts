import type { ClipName } from '../types';

/** Every dance clip authored in blender/scripts/build_characters.py (all 24 frames = 2 beats, BPM-synced). */
export const DANCE_CLIPS = ['Dance', 'DanceB', 'DanceSway', 'DanceTwist', 'DancePoint', 'DanceRobot', 'DanceClap', 'DanceRun'] as const satisfies readonly ClipName[];
export type DanceClip = (typeof DANCE_CLIPS)[number];

/** Energetic subset used by "Quẩy" (hype). */
export const HYPE_CLIPS: readonly DanceClip[] = ['DanceB', 'DanceClap', 'DanceRun', 'DancePoint', 'DanceRobot'];

/** How long a freestyler keeps one move before switching: 8 beats at 120 BPM. */
export const DANCE_SLOT_MS = 4000;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A per-character shuffled order of moves, so two dancers rarely do the same thing at the same time. */
function order<T>(seed: string, pool: readonly T[]): T[] {
  const out = [...pool];
  let h = hash(seed);
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Freestyle: the move a character is doing at `nowMs` (room clock, so every client agrees).
 * Each character walks its own shuffled routine and starts at its own offset.
 */
export function freestyle<T extends ClipName = DanceClip>(seed: string, nowMs: number, pool: readonly T[] = DANCE_CLIPS as unknown as readonly T[]): T {
  const seq = order(seed, pool);
  const slot = Math.floor(nowMs / DANCE_SLOT_MS) + (hash(seed + '#') % seq.length);
  return seq[slot % seq.length];
}
