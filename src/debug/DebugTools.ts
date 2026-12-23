import { lounge } from '../online/LoungeSystem';
import { useLounge } from '../online/loungeStore';
/**
 * Development / QA-only tools. Imported dynamically behind `DEBUG` (src/debug/flags.ts), so none of this ships in
 * the production bundle. The same functions back the in-game debug panel (F9) and the Playwright suite (window.__pbm).
 */
import type { RootState } from '@react-three/fiber';
import { Vector3, type Mesh, type Object3D } from 'three';
import { G, setG, useGame, clamp, type GameSpeed } from '../stores/gameStore';
import { sim } from '../gameplay/sim';
import { GameStateManager, decideEnding, regularsCount, type EndingId } from '../systems/GameStateManager';
import { SaveSystem } from '../systems/SaveSystem';
import { Actions } from '../gameplay/actions';
import { BarSystem } from '../systems/BarSystem';
import { EventSystem, EVENT_MAP } from '../events/EventSystem';
import { DialogueSystem, DIALOGUES } from '../systems/DialogueSystem';
import { CustomerSystem } from '../systems/CustomerSystem';
import { StaffSystem } from '../systems/StaffSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import { MixerController } from '../audio/MixerController';
import { AudioEngine } from '../audio/AudioEngine';
import { CHARACTERS } from '../data/characters';
import { RECIPE_MAP, GLASSES, INGREDIENTS, GARNISHES } from '../data/menu';
import { LIGHT_PRESETS, weekdayOf, CLOSE_AT } from '../data/world';
import { CLIP_INFO } from '../systems/AnimationSystem';
import type { ClipName, Weekday } from '../types';
import { tvView } from '../scenes/tvGeometry';
import { ytView } from '../online/ytView';

let three: RootState | null = null;
/** Called from the render loop (debug builds only). */
export function registerThree(state: RootState) {
  three = state;
}

export const CLIPS = Object.keys(CLIP_INFO) as ClipName[];
export const EVENT_IDS = Object.keys(EVENT_MAP);
export const SPAWNABLE = ['walkin', ...CHARACTERS.filter((c) => c.id !== 'walkin' && c.id !== 'long' && c.id !== 'kai').map((c) => c.id)];

/** Prerequisites some events need before they can make sense (a seated guest to play guitar, Kai on Friday…). */
function prepareEvent(id: string) {
  const s = G();
  const seatedWalkin = () => sim.customers.some((c) => c.state === 'seated' && c.defId === 'walkin');
  if ((id === 'guitar' || id === 'friends') && !seatedWalkin()) {
    const seat = CustomerSystem.freeSeat();
    if (seat >= 0) GameStateManager.seatInstantly('walkin', seat);
  }
  if (id === 'patrol' && s.heat <= 80) setG({ heat: 85 });
  if (id === 'complaint' && s.heat <= 58) setG({ heat: 62 });
  if (id === 'ice') setG((st) => ({ inventory: { ...st.inventory, da: 0 } }));
  if (id === 'speaker' && !s.setup.speakers) Actions.toggleSpeakers();
  if (id === 'fan' && !s.setup.fans) Actions.toggleFans();
  if (id === 'stuck_rain') setG((st) => ({ weather: { ...st.weather, rain: 0.8, target: 0.8, label: 'Mưa lớn' } }));
}

export const DebugTools = {
  // ------------------------------------------------------------------ time
  setSpeed(v: GameSpeed) {
    setG({ speed: v, paused: false });
  },
  setMinute(m: number) {
    setG({ minute: clamp(m, 0, CLOSE_AT + 29) });
  },
  /** Advance the simulation by N game minutes as fast as the frame loop allows (x32). Resolves when reached. */
  async fastForward(minutes: number, opts: { autoplay?: boolean } = {}) {
    const target = Math.min(CLOSE_AT + 29, G().minute + minutes);
    const prev = G().speed;
    setG({ speed: 32, paused: false });
    while (G().phase === 'playing' && G().minute < target) {
      if (opts.autoplay) this.autoplayStep();
      if (G().activeDialogue) DialogueSystem.finish();
      await new Promise((r) => setTimeout(r, 50));
    }
    setG({ speed: prev || 1 });
    return G().minute;
  },
  /** Restart tonight as the given weekday (0 = Thứ Hai … 6 = Chủ Nhật), keeping money/progress. */
  setWeekday(wd: Weekday) {
    const s = G();
    let day = s.day;
    while (weekdayOf(day) !== wd) day++;
    setG({ day: Math.min(day, s.seasonLength), phase: 'playing' });
    if (weekdayOf(G().day) !== wd) setG({ day: day });
    GameStateManager.startNight();
  },
  setDay(day: number) {
    setG({ day: Math.max(1, Math.round(day)), phase: 'playing' });
    GameStateManager.startNight();
  },

  // ------------------------------------------------------------------ customers
  spawn(defId = 'walkin', opts: { seated?: boolean; takeaway?: boolean } = {}) {
    if (opts.takeaway) {
      CustomerSystem.spawnTakeaway();
      return sim.customers[sim.customers.length - 1]?.uid ?? null;
    }
    if (opts.seated) {
      const seat = CustomerSystem.freeSeat();
      if (seat < 0) return null;
      GameStateManager.seatInstantly(defId, seat);
      const c = sim.customers[sim.customers.length - 1];
      c.drinks = 0;
      c.drinkLeft = 0;
      c.stayUntil = G().minute + 60;
      return c.uid;
    }
    return CustomerSystem.spawn(defId)?.uid ?? null;
  },
  customers() {
    return sim.customers.map((c) => ({ uid: c.uid, defId: c.defId, state: c.state, clip: c.clip, seat: c.seat, waiting: c.waitingDrink, order: c.order, sat: Math.round(c.satisfaction), dialogueId: c.dialogueId, talked: c.talked, x: c.pos.x, z: c.pos.z }));
  },
  /** Give a seated regular their next story beat right now. */
  offerDialogue(characterId: string) {
    let c = sim.customers.find((x) => x.defId === characterId && x.state === 'seated');
    if (!c) {
      const uid = this.spawn(characterId, { seated: true });
      c = sim.customers.find((x) => x.uid === uid);
    }
    if (!c) return null;
    c.talked = false;
    c.dialogueId = DialogueSystem.findFor(characterId);
    return c.dialogueId ? { uid: c.uid, dialogueId: c.dialogueId } : null;
  },

  // ------------------------------------------------------------------ events
  triggerEvent(id: string) {
    if (!EVENT_MAP[id]) return false;
    if (G().activeEvent) EventSystem.close();
    prepareEvent(id);
    EventSystem.trigger(id);
    return G().activeEvent?.id === id;
  },

  // ------------------------------------------------------------------ animation
  /** Force Long (and Kai, if on stage) to loop a clip; null returns control to the game. */
  playStaffClip(clip: ClipName | null) {
    sim.debug.staffClip = clip;
  },
  /** Put a test customer on the sidewalk playing a clip in place (state 'npc' keeps the clip). */
  playCustomerClip(clip: ClipName, defId = 'walkin') {
    let c = sim.customers.find((x) => x.name === '[debug]');
    if (!c) {
      c = CustomerSystem.makeCustomer(defId, { state: 'npc', name: '[debug]' });
      c.pos = { x: -1.2, z: 3.2 };
      c.y = 0.15;
      c.yaw = 0;
      c.path = [];
      sim.customers.push(c);
      setG((s) => ({ customersVersion: s.customersVersion + 1 }));
    }
    c.clip = clip;
    c.clipTimer = 9999;
    return c.uid;
  },
  clearDebugCustomer() {
    sim.customers = sim.customers.filter((x) => x.name !== '[debug]');
    setG((s) => ({ customersVersion: s.customersVersion + 1 }));
  },
  clips() {
    return CLIPS;
  },
  events() {
    return EVENT_IDS;
  },
  anim(key: string) {
    return sim.debug.anim[key] ?? null;
  },

  // ------------------------------------------------------------------ economy
  setMoney(v: number) {
    setG({ money: Math.round(v) });
  },
  addMoney(v: number) {
    setG((s) => ({ money: s.money + Math.round(v) }));
  },

  // ------------------------------------------------------------------ lighting
  /** Lock the lighting to one of the six time-of-day presets (index) or null for the live clock. */
  setLightPreset(i: number | null) {
    sim.debug.lightPreset = i === null ? null : Math.max(0, Math.min(LIGHT_PRESETS.length - 1, i));
  },
  lightPresets() {
    return LIGHT_PRESETS.map((p, i) => ({ i, label: p.label }));
  },

  // ------------------------------------------------------------------ endings
  /** Set the season state so `decideEnding` yields the requested ending, then finish the last night for real. */
  stageEnding(id: EndingId) {
    const base = { day: G().seasonLength, negativeDays: 0, flags: G().flags.filter((f) => f !== 'sponsor') };
    const rel = { ...G().relationships };
    const setAff = (v: number) => ['linh', 'nam', 'bac_tu'].forEach((k) => (rel[k] = { ...rel[k], affinity: v }));
    if (id === 'tan_so_0') {
      setAff(40);
      setG({ ...base, money: 4_000_000, identityScore: 72, reputation: 55, relationships: rel });
    } else if (id === 'hoa_tan') {
      setAff(0);
      setG({ ...base, money: 9_000_000, identityScore: 30, reputation: 50, relationships: rel });
    } else {
      setAff(0);
      setG({ ...base, money: 900_000, identityScore: 40, reputation: 20, relationships: rel });
    }
    return decideEnding(G());
  },
  playEnding(id: EndingId) {
    GameStateManager.startEnding(id);
  },
  decideEnding() {
    return decideEnding(G());
  },
  regulars() {
    return regularsCount();
  },

  // ------------------------------------------------------------------ simple bot (week-long automation)
  autoplayStep() {
    const s = G();
    if (s.phase !== 'playing') return;
    if (s.minute < 30) {
      if (s.setup.doorOpen < 0.5) Actions.toggleDoor();
      if (!s.setup.neon) Actions.toggleNeon();
      if (!s.setup.fans) Actions.toggleFans();
      if (!s.setup.speakers) Actions.toggleSpeakers();
      if (!s.setup.record) Actions.chooseRecord(['rainy_sidewalk', 'vietnamese_coffee', 'midnight_lofi', 'broken_radio', 'underground_bass', 'friday_night', 'vietnamese_coffee'][weekdayOf(s.day)]);
      if (!s.setup.coffeePrepped && s.inventory.ca_phe >= 12) BarSystem.prepCoffee();
    }
    if (s.orders.length) BarSystem.quickCraftAll();
    if (s.dirtyTables.length) Actions.cleanAll();
    if (s.activeEvent?.choices?.length) EventSystem.choose(s.activeEvent.choices[0].id);
    if (s.activeDialogue) {
      const c = DialogueSystem.current();
      if (c?.node.choices) DialogueSystem.choose(0);
      else DialogueSystem.advance();
    } else {
      const c = sim.customers.find((x) => x.dialogueId && !x.talked && x.state === 'seated');
      if (c && c.dialogueId) DialogueSystem.start(c.dialogueId, c.uid);
    }
    if (s.minute > 210 && s.mix.master.volume > 0.45) MixerController.setMaster({ volume: 0.42 });
    if (s.heat > 70 && s.setup.record !== 'silent_frequency') MixerController.applyPreset('silent_frequency', false);
    if (s.minute >= CLOSE_AT || s.closing) {
      if (s.setup.speakers || s.setup.neon || s.setup.fans) Actions.shutdownAll();
      if (s.setup.doorOpen > 0.5) Actions.toggleDoor();
      Actions.cleanAll();
    }
  },

  // ------------------------------------------------------------------ scene probes (for automated checks)
  object(name: string) {
    const o = three?.scene.getObjectByName(name);
    if (!o) return null;
    let visible = true;
    for (let p: Object3D | null = o; p; p = p.parent) visible &&= p.visible;
    const m = o as Mesh;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as { opacity?: number; emissiveIntensity?: number } | undefined;
    return {
      visible,
      position: o.position.toArray(),
      rotation: [o.rotation.x, o.rotation.y, o.rotation.z],
      scale: o.scale.toArray(),
      opacity: mat?.opacity,
      emissiveIntensity: mat?.emissiveIntensity,
    };
  },
  names(prefix: string) {
    const out: string[] = [];
    three?.scene.traverse((o) => o.name.startsWith(prefix) && out.push(o.name));
    return out;
  },
  /** CSS pixel position of a world point (for clicking 3D hotspots). */
  project(x: number, y: number, z: number) {
    if (!three) return null;
    const v = new Vector3(x, y, z).project(three.camera);
    const r = three.gl.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, inView: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
  },
  renderer() {
    if (!three) return null;
    const info = three.gl.info;
    let objects = 0;
    three.scene.traverse(() => objects++);
    return { geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0, sceneObjects: objects, ...sim.frameStats };
  },
  lights() {
    if (!three) return [];
    const out: { type: string; intensity: number; color: string; pos: number[] }[] = [];
    three.scene.traverse((o) => {
      const l = o as unknown as { isLight?: boolean; type: string; intensity: number; color: { getHexString: () => string } };
      if (l.isLight) out.push({ type: l.type, intensity: Math.round(l.intensity * 100) / 100, color: l.color.getHexString(), pos: o.position.toArray().map((v) => Math.round(v * 10) / 10) });
    });
    return out;
  },
  audio() {
    const eng = AudioEngine as unknown as { ctx: AudioContext | null; eqLow?: BiquadFilterNode; masterGain?: GainNode };
    const lv = AudioEngine.getLevels();
    return {
      state: eng.ctx?.state ?? 'none',
      eqLowGain: eng.eqLow?.gain.value ?? null,
      masterGain: eng.masterGain?.gain.value ?? null,
      rms: lv.rms,
      bass: lv.bass,
      beat: lv.beat,
      bpm: lv.bpm,
    };
  },
  state() {
    const s = G();
    return {
      phase: s.phase, day: s.day, weekday: weekdayOf(s.day), minute: s.minute, speed: s.speed, paused: s.paused, money: s.money,
      vibe: s.vibe, heat: s.heat, reputation: s.reputation, identity: s.identityScore, energy: s.energy, closing: s.closing,
      outage: s.outage, patrol: s.patrol, rain: s.weather.rain, rainTarget: s.weather.target, panel: s.panel, setup: s.setup,
      orders: s.orders.length, dirty: s.dirtyTables.length, event: s.activeEvent?.id ?? null, dialogue: s.activeDialogue?.defId ?? null,
      ledger: { customers: s.ledger.customers, served: s.ledger.served, revenue: s.ledger.revenue, tips: s.ledger.tips, expenses: s.ledger.expenses.reduce((a, e) => a + e.amount, 0), leftAngry: s.ledger.leftAngry },
      analysis: { loudness: sim.analysis.loudness, bass: sim.analysis.bass, energy: sim.analysis.energy, silent: sim.analysis.silent },
      mix: { bass: s.mix.master.bass, volume: s.mix.master.volume, bpm: s.mix.master.bpm }, record: s.setup.record,
      dayHistory: s.dayHistory, upgrades: s.upgrades, endingId: s.endingId, slot: s.slot, guests: sim.customers.filter((c) => c.state !== 'gone' && !c.isNeighbor).length,
    };
  },
};

export type DebugToolsType = typeof DebugTools;

export function installWindowApi() {
  (window as unknown as { __pbm: unknown }).__pbm = {
    G, setG, useGame, sim, GameStateManager, SaveSystem, Actions, BarSystem, EventSystem, DialogueSystem, MixerController,
    CustomerSystem, StaffSystem, UpgradeSystem, AudioEngine, DIALOGUES, debug: DebugTools, lounge, L: useLounge.getState, tvView, ytView,
    data: { RECIPE_MAP, GLASSES, INGREDIENTS, GARNISHES },
  };
}
