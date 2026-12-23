import { describe, expect, it, beforeEach } from 'vitest';
import { analyzeMix, effectiveLevels, musicFit } from '../src/audio/mixMath';
import { PRESETS, PRESET_MAP, presetToMix } from '../src/audio/presets';
import { heatDelta } from '../src/systems/AtmosphereSystem';
import { evaluateCraft, emptyCraft } from '../src/systems/BarSystem';
import { decideEnding } from '../src/systems/GameStateManager';
import { DIALOGUES } from '../src/systems/DialogueSystem';
import { EVENT_COUNT } from '../src/events/EventSystem';
import { RECIPES, canMake, stockNeeds, START_INVENTORY } from '../src/data/menu';
import { CHARACTERS } from '../src/data/characters';
import { G, setG, freshGame, initialRelationships } from '../src/stores/gameStore';
import { SaveSystem } from '../src/systems/SaveSystem';
import { EconomySystem, RENT_PER_DAY } from '../src/systems/EconomySystem';
import { clockString, weekdayOf, DAY_THEMES, UPGRADES } from '../src/data/world';
import { UpgradeSystem } from '../src/systems/UpgradeSystem';

// minimal localStorage for SaveSystem
class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key() { return null; }
  get length() { return this.m.size; }
}
(globalThis as unknown as { localStorage: MemStorage }).localStorage = new MemStorage();

describe('audio mix analysis', () => {
  it('mute and solo follow mixer semantics', () => {
    const mix = presetToMix(PRESET_MAP.vietnamese_coffee);
    mix.channels.guitar.solo = true;
    const L = effectiveLevels(mix);
    expect(L.guitar).toBeGreaterThan(0);
    expect(L.drums).toBe(0);
    mix.channels.guitar.mute = true;
    expect(effectiveLevels(mix).guitar).toBe(0);
  });

  it('presets have distinct characters', () => {
    const a = (id: string) => analyzeMix(presetToMix(PRESET_MAP[id]));
    expect(a('friday_night').commercial).toBeGreaterThan(a('vietnamese_coffee').commercial);
    expect(a('underground_bass').bass).toBeGreaterThan(a('silent_frequency').bass);
    expect(a('silent_frequency').loudness).toBeLessThan(a('friday_night').loudness);
    expect(a('vietnamese_coffee').identity).toBeGreaterThan(a('friday_night').identity);
    expect(a('broken_radio').profile.experimental).toBeGreaterThan(0.5);
  });

  it('speakers off means silence', () => {
    const r = analyzeMix(presetToMix(PRESET_MAP.friday_night), { speakersOn: false });
    expect(r.silent).toBe(true);
    expect(r.loudness).toBe(0);
  });

  it('music fit rewards matching taste', () => {
    const lofi = analyzeMix(presetToMix(PRESET_MAP.midnight_lofi));
    expect(musicFit(lofi, ['lofi'], 0.5)).toBeGreaterThan(musicFit(lofi, ['commercial'], 0.9));
  });

  it('has 8 presets', () => expect(PRESETS.length).toBe(8));
});

describe('neighbourhood heat', () => {
  const base = { loudness: 0.5, bass: 0.4, crowd: 8, minute: 120, doorOpen: 1, soundproof: false, plants: false, sensitivity: 1, silent: false };
  it('loud music after 23:00 heats faster', () => {
    expect(heatDelta({ ...base, minute: 220 })).toBeGreaterThan(heatDelta(base));
  });
  it('closing the door and soundproofing reduce heat', () => {
    const loud = { ...base, loudness: 0.95, bass: 0.95 };
    expect(heatDelta({ ...loud, doorOpen: 0 })).toBeLessThan(heatDelta(loud));
    expect(heatDelta({ ...loud, soundproof: true })).toBeLessThan(heatDelta(loud));
  });
  it('quiet ambient cools the street down', () => {
    expect(heatDelta({ ...base, loudness: 0.1, bass: 0.05, silent: false })).toBeLessThan(0);
  });
  it('Friday Night at full blast eventually triggers complaints within a night', () => {
    const a = analyzeMix(presetToMix(PRESET_MAP.friday_night));
    const d = heatDelta({ ...base, loudness: a.loudness, bass: a.bass, minute: 220, sensitivity: 1.3 });
    expect(d * 60).toBeGreaterThan(60); // >60 heat per game hour late at night
  });
});

describe('bar crafting', () => {
  it('a perfect den da scores ~1', () => {
    const r = evaluateCraft('den_da', { glass: 'thuy_tinh', ingredients: ['ca_phe'], ice: 2, sugar: 20, fill: 0.85, mix: 'stir', mixCount: 5, garnish: 'none' }, [10, 30]);
    expect(r.quality).toBeGreaterThan(0.97);
    expect(r.notes).toHaveLength(0);
  });
  it('mistakes cost points and are explained', () => {
    const r = evaluateCraft('tra_dao', { ...emptyCraft(), glass: 'nhua', ingredients: ['tra'], ice: 0, sugar: 90, fill: 1.0, mix: 'stir', mixCount: 1 }, [30, 60]);
    expect(r.quality).toBeLessThan(0.45);
    expect(r.notes.length).toBeGreaterThan(3);
  });
  it('every recipe is makeable from starting stock', () => {
    for (const r of RECIPES) expect(canMake(r.id, START_INVENTORY)).toBe(true);
    expect(stockNeeds('cold_brew').ca_phe).toBe(2);
  });
  it('menu prices match the design document', () => {
    const p = Object.fromEntries(RECIPES.map((r) => [r.id, r.price]));
    expect(p).toMatchObject({ den_da: 25000, sua_da: 30000, bac_xiu: 35000, cold_brew: 45000, tra_dao: 40000, tra_chanh: 25000, soda_chanh: 40000, freq_zero: 65000 });
  });
});

describe('content', () => {
  it('has at least 50 dialogues, 10 secrets, 3 long arcs', () => {
    expect(DIALOGUES.length).toBeGreaterThanOrEqual(50);
    expect(DIALOGUES.filter((d) => d.secret).length).toBeGreaterThanOrEqual(10);
    for (const arc of ['linh', 'nam', 'tu']) expect(DIALOGUES.filter((d) => d.arc === arc).length).toBeGreaterThanOrEqual(5);
  });
  it('dialogue graphs are well formed', () => {
    for (const d of DIALOGUES) {
      expect(d.nodes[d.start], d.id).toBeDefined();
      for (const [id, n] of Object.entries(d.nodes)) {
        if (n.next) expect(d.nodes[n.next], `${d.id}.${id}.next`).toBeDefined();
        for (const c of n.choices ?? []) if (c.next) expect(d.nodes[c.next], `${d.id}.${id} choice`).toBeDefined();
      }
      const first = Object.values(d.nodes).find((n) => n.choices);
      expect(first?.choices?.length, d.id).toBe(4); // ask / music / treat / topic
    }
  });
  it('dialogue ids are unique and reference real characters', () => {
    const ids = new Set(DIALOGUES.map((d) => d.id));
    expect(ids.size).toBe(DIALOGUES.length);
    const chars = new Set(CHARACTERS.map((c) => c.id));
    for (const d of DIALOGUES) expect(chars.has(d.character), d.id).toBe(true);
  });
  it('first 7 days have story content', () => {
    const early = DIALOGUES.filter((d) => (d.conditions?.minDay ?? 1) <= 7);
    expect(early.length).toBeGreaterThanOrEqual(30);
  });
  it('has 15 events, 10+ characters, 7 day themes, 11 upgrades', () => {
    expect(EVENT_COUNT).toBe(15);
    expect(CHARACTERS.length).toBeGreaterThanOrEqual(10);
    expect(DAY_THEMES).toHaveLength(7);
    expect(UPGRADES.length).toBe(11);
  });
});

describe('endings', () => {
  const base = { money: 6_000_000, identityScore: 70, reputation: 60, negativeDays: 0, flags: [] as string[], seasonLength: 28 as const, relationships: initialRelationships() };
  it('debt closes the shop', () => {
    expect(decideEnding({ ...base, negativeDays: 2 })).toBe('dong_cua');
    expect(decideEnding({ ...base, money: 200_000 })).toBe('dong_cua');
  });
  it('no profit and no community closes the shop', () => {
    expect(decideEnding({ ...base, money: 2_200_000, reputation: 5 })).toBe('dong_cua');
  });
  it('rich but generic dissolves', () => {
    expect(decideEnding({ ...base, money: 20_000_000, identityScore: 30 })).toBe('hoa_tan');
  });
  it('identity + regulars = Frequency Zero', () => {
    const rel = initialRelationships();
    rel.linh.affinity = 40;
    rel.nam.affinity = 30;
    rel.bac_tu.affinity = 30;
    expect(decideEnding({ ...base, relationships: rel })).toBe('tan_so_0');
  });
});

describe('save system & economy', () => {
  beforeEach(() => {
    setG({ ...freshGame(7), slot: 1 });
  });
  it('round-trips a save slot including story state', () => {
    setG({ day: 4, money: 1234567, flags: ['linh_father'], upgrades: ['neon'] });
    expect(SaveSystem.save(1, true)).toBe(true);
    setG({ ...freshGame(7) });
    expect(G().day).toBe(1);
    expect(SaveSystem.load(1)).toBe(true);
    expect(G().day).toBe(4);
    expect(G().money).toBe(1234567);
    expect(G().flags).toContain('linh_father');
    expect(G().upgrades).toContain('neon');
  });
  it('export/import JSON works and rejects garbage', () => {
    SaveSystem.save(1, true);
    const json = SaveSystem.exportJSON(1);
    expect(SaveSystem.importJSON(json, 2)).toBe(true);
    expect(SaveSystem.read(2)?.data.day).toBe(G().day);
    expect(SaveSystem.importJSON('{"nope":1}', 0)).toBe(false);
  });
  it('nightly expenses include rent and Friday DJ fee', () => {
    setG({ day: 5, guestDJ: 'kai' });
    const ex = EconomySystem.nightlyExpenses();
    expect(ex.find((e) => e.label.includes('thuê'))?.amount).toBe(RENT_PER_DAY);
    expect(ex.some((e) => e.label.includes('DJ'))).toBe(true);
  });
  it('upgrades cost money and toggle 3D nodes', () => {
    setG({ money: 3_000_000 });
    expect(UpgradeSystem.buy('soundproof')).toBe(true);
    expect(G().money).toBe(800_000);
    expect(UpgradeSystem.buy('espresso')).toBe(false);
    const vis = UpgradeSystem.visibility(['speakers']);
    expect(vis.UPGRADE_speakers).toBe(true);
    expect(vis.Speaker_L).toBe(false);
  });
  it('time helpers', () => {
    expect(clockString(0)).toBe('19:30');
    expect(clockString(330)).toBe('01:00');
    expect(weekdayOf(1)).toBe(0);
    expect(weekdayOf(7)).toBe(6);
    expect(weekdayOf(8)).toBe(0);
  });
});
