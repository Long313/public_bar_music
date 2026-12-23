import { describe, expect, it } from 'vitest';
import { DANCE_CLIPS, DANCE_SLOT_MS, HYPE_CLIPS, freestyle } from '../src/data/dances';
import { CLIP_INFO } from '../src/systems/AnimationSystem';
import { MOVE_CLIPS, actionClip } from '../src/online/LoungeSystem';

describe('dance moves', () => {
  it('every dance clip is registered, loops and follows the beat', () => {
    for (const c of DANCE_CLIPS) expect(CLIP_INFO[c]).toMatchObject({ loop: true, bpmSync: true });
    for (const c of Object.values(MOVE_CLIPS)) expect(DANCE_CLIPS).toContain(c);
  });
  it('freestyle is deterministic, changes move every slot and visits the whole routine', () => {
    const seen = new Set<string>();
    let changes = 0;
    let prev = '';
    for (let i = 0; i < DANCE_CLIPS.length; i++) {
      const c = freestyle('p1', i * DANCE_SLOT_MS + 10);
      expect(freestyle('p1', i * DANCE_SLOT_MS + 10)).toBe(c);
      if (prev && c !== prev) changes++;
      prev = c;
      seen.add(c);
    }
    expect(seen.size).toBe(DANCE_CLIPS.length);
    expect(changes).toBe(DANCE_CLIPS.length - 1);
  });
  it('different characters dance differently at the same moment', () => {
    const at = 123 * DANCE_SLOT_MS;
    const moves = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => freestyle(id, at)));
    expect(moves.size).toBeGreaterThan(2);
  });
  it('hype freestyle only uses energetic moves; picked moves stick', () => {
    for (let i = 0; i < 20; i++) expect(HYPE_CLIPS).toContain(actionClip('danceB', false, 'x', i * DANCE_SLOT_MS));
    expect(actionClip('robot', false, 'x', 0)).toBe('DanceRobot');
    expect(actionClip('robot', false, 'x', 9e6)).toBe('DanceRobot');
  });
});
