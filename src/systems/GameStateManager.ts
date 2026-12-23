import { LoungeSystem } from '../online/LoungeSystem';
import { G, setG, clamp, emptyLedger, freshGame, initialSetup, toast, logTonight, type GameState } from '../stores/gameStore';
import { sim, resetSim } from '../gameplay/sim';
import { CLOSE_AT, DAY_THEMES, ENDINGS, weekdayOf, WEEKDAY_VN } from '../data/world';
import { CHARACTERS } from '../data/characters';
import { TimeSystem } from './TimeSystem';
import { CustomerSystem } from './CustomerSystem';
import { AtmosphereSystem } from './AtmosphereSystem';
import { WeatherSystem } from './WeatherSystem';
import { EconomySystem } from './EconomySystem';
import { DialogueSystem } from './DialogueSystem';
import { BarSystem } from './BarSystem';
import { StaffSystem } from './StaffSystem';
import { SaveSystem } from './SaveSystem';
import { EventSystem } from '../events/EventSystem';
import { AudioEngine } from '../audio/AudioEngine';
import { MixerController } from '../audio/MixerController';
import { PRESET_MAP, presetToMix } from '../audio/presets';

export type EndingId = 'hoa_tan' | 'dong_cua' | 'tan_so_0';

let lastAutosaveMinute = 0;

export function regularsCount(s: GameState = G()): number {
  const threshold = s.seasonLength === 7 ? 15 : 25;
  return CHARACTERS.filter((c) => c.regular && (s.relationships[c.id]?.affinity ?? 0) >= threshold).length;
}

/** Pure ending decision (unit tested). */
export function decideEnding(s: Pick<GameState, 'money' | 'identityScore' | 'reputation' | 'negativeDays' | 'flags' | 'seasonLength' | 'relationships'>): EndingId {
  if (s.negativeDays >= 2) return 'dong_cua';
  const regs = regularsCount(s as GameState);
  if (s.money < 1_500_000) return 'dong_cua';
  const identity = s.identityScore - (s.flags.includes('sponsor') ? 15 : 0);
  if (identity >= 50 && regs >= 2 && s.reputation >= 40) return 'tan_so_0';
  // made money but lost the regulars / the identity
  if (s.money >= 5_000_000) return 'hoa_tan';
  // neither community nor profit: the shop cannot go on
  return 'dong_cua';
}

export const GameStateManager = {
  async newGame(slot: number, seasonLength: 7 | 28) {
    await AudioEngine.start().catch(() => undefined);
    setG({ ...freshGame(seasonLength), slot, phase: 'playing', panel: null, focus: { kind: 'overview' }, tutorialSeen: false });
    this.startNight();
    SaveSystem.save(slot, true);
  },

  async continueGame(slot: number) {
    await AudioEngine.start().catch(() => undefined);
    const atReport = SaveSystem.read(slot)?.data.phase === 'report';
    if (!SaveSystem.load(slot)) return false;
    const s = G();
    if (s.endingId) {
      this.startEnding(s.endingId);
      return true;
    }
    if (atReport) {
      resetSim();
      setG((st) => ({ phase: 'report', panel: null, paused: false, activeEvent: null, activeDialogue: null, customersVersion: st.customersVersion + 1 }));
      AudioEngine.setEnvironment({ speakers: false, fans: false, outage: false });
      return true;
    }
    setG({ phase: 'playing', panel: null, paused: false, speed: 1 });
    this.resumeNight();
    return true;
  },

  async freeMix() {
    await AudioEngine.start().catch(() => undefined);
    resetSim();
    setG({ ...freshGame(7), phase: 'freemix', minute: 190, panel: 'mixer', setup: { ...initialSetup(), doorOpen: 1, neon: true, fans: true, speakers: true, disco: true, record: 'midnight_lofi' } });
    sim.doorTarget = 1;
    MixerController.applyPreset('midnight_lofi', false);
    AudioEngine.setEnvironment({ speakers: true, fans: true, outage: false });
    // a few ambient guests to watch while mixing
    for (let i = 0; i < 6; i++) this.seatInstantly(['linh', 'nam', 'minh', 'an', 'walkin', 'walkin'][i], i * 1 + (i > 2 ? 1 : 0));
  },

  seatInstantly(defId: string, seatIdx: number) {
    const c = CustomerSystem.makeCustomer(defId);
    const seat = sim.seats[seatIdx];
    if (!seat) return;
    c.seat = seatIdx;
    c.pos = { x: seat.x, z: seat.z };
    c.yaw = seat.yaw;
    c.y = 0.15;
    c.state = 'seated';
    c.clip = 'SitIdle';
    c.drinks = 1;
    c.drinkLeft = 1;
    c.stayUntil = 9999;
    c.satisfaction = 75;
    c.mood = 'happy';
    sim.customers.push(c);
    setG((s) => ({ customersVersion: s.customersVersion + 1 }));
  },

  /** 19:30 — reset tonight's state. */
  startNight() {
    resetSim();
    StaffSystem.reset();
    DialogueSystem.resetNight();
    EventSystem.resetNight();
    const s = G();
    const wd = weekdayOf(s.day);
    // purchases made on yesterday's report screen (after closing the books) belong to today's ledger
    const carried = s.ledger.closedAt !== undefined ? s.ledger.expenses.slice(s.ledger.closedAt).map((e) => ({ ...e, label: `${e.label} (mua sau giờ đóng cửa)` })) : [];
    setG({
      minute: 0,
      setup: initialSetup(),
      ledger: { ...emptyLedger(), expenses: carried },
      orders: [],
      dirtyTables: [],
      outage: false,
      acoustic: false,
      patrol: 0,
      closing: false,
      closedEarly: false,
      heat: Math.max(0, s.heat * 0.2),
      vibe: 30,
      guestDJ: wd === 4 ? 'kai' : null,
      activeDialogue: null,
      activeEvent: null,
      paused: false,
      speed: s.speed || 1,
      customersVersion: s.customersVersion + 1,
    });
    sim.doorTarget = 0;
    WeatherSystem.planNight();
    CustomerSystem.planNight();
    const theme = DAY_THEMES[wd];
    setG({ mix: presetToMix(PRESET_MAP[theme.suggestedPreset]) });
    MixerController.sync();
    AudioEngine.setEnvironment({ speakers: false, fans: false, outage: false, acoustic: false, traffic: wd >= 4 ? 0.9 : 0.6 });
    logTonight(`${WEEKDAY_VN[wd]} — ${theme.name}: ${theme.desc}`, 'info');
    lastAutosaveMinute = 0;
    this.restock();
  },

  /** Morning delivery: auto-reorder the suggested packs (toggle in Settings), otherwise warn about low stock. */
  restock() {
    const s = G();
    const sug = EconomySystem.suggestedRestock(s.inventory);
    const keys = Object.keys(sug) as (keyof typeof sug)[];
    if (!keys.length) return;
    if (s.settings.autoRestock) {
      let spent = 0;
      for (const k of keys) {
        const before = G().money;
        if (EconomySystem.buyStock(k, sug[k] ?? 1)) spent += before - G().money;
      }
      if (spent > 0) toast(`Nhập hàng tự động: ${spent.toLocaleString('vi-VN')}đ`, 'info');
    } else {
      toast('Kho sắp hết nguyên liệu — vào Nâng cấp › Nhập hàng!', 'bad');
    }
  },

  resumeNight() {
    resetSim();
    StaffSystem.reset();
    DialogueSystem.resetNight();
    EventSystem.resetNight();
    const s = G();
    sim.doorTarget = s.setup.doorOpen;
    CustomerSystem.planNight();
    sim.regularsTonight.forEach((r) => (r.spawned = r.at < s.minute));
    MixerController.sync();
    AudioEngine.setEnvironment({ speakers: s.setup.speakers, fans: s.setup.fans, outage: false });
    setG({ outage: false, acoustic: false, activeEvent: null, activeDialogue: null, customersVersion: s.customersVersion + 1 });
  },

  /** Called every frame from the R3F loop. */
  tick(realDt: number) {
    const dt = Math.min(0.1, realDt);
    const s = G();
    if (s.phase === 'online') {
      StaffSystem.frameTick(dt, 1);
      LoungeSystem.frameTick(dt);
      AtmosphereSystem.refreshAnalysis();
      return;
    }
    if (s.phase === 'freemix' || s.phase === 'ending' || s.phase === 'menu' || s.phase === 'credits') {
      CustomerSystem.frameTick(dt, 1);
      StaffSystem.frameTick(dt, 1);
      sim.realTime += dt;
      sim.analysis = sim.analysis; // keep
      if (s.phase === 'freemix') AtmosphereSystem.refreshAnalysis();
      return;
    }
    if (s.phase !== 'playing') return;
    const running = !s.paused && s.speed > 0 && !s.activeDialogue;
    const speed = running ? s.speed : 0;
    sim.realTime += dt * speed;
    EventSystem.frameTick(dt);
    if (sim.speakerGlitch > 0 && sim.speakerGlitch < 900) sim.speakerGlitch -= dt * speed;
    const dMin = TimeSystem.advance(dt);
    if (running) {
      sim.minuteAcc += dMin;
      if (sim.minuteAcc >= 0.25) {
        const m = sim.minuteAcc;
        sim.minuteAcc = 0;
        AtmosphereSystem.minuteTick(m);
        WeatherSystem.minuteTick(m);
        CustomerSystem.minuteTick(m);
        EventSystem.minuteTick();
        EventSystem.autoDismiss();
        this.checkThresholds();
      }
    }
    CustomerSystem.frameTick(dt, speed || (s.activeDialogue ? 1 : 0));
    StaffSystem.frameTick(dt, speed || 1);
    BarSystem.frameTick();
    // glitchy speakers cut out intermittently
    AudioEngine.setEnvironment({ speakers: s.setup.speakers && !(sim.speakerGlitch > 0 && Math.sin(sim.realTime * 3.1) > 0.2) });
    const m = G().minute;
    if (m - lastAutosaveMinute >= 60) {
      lastAutosaveMinute = m;
      SaveSystem.save(G().slot, true);
    }
    if (m >= CLOSE_AT && !G().closing) {
      setG({ closing: true });
      toast('01:00 — Last call! Khách lần lượt ra về; order chưa pha sẽ bị hủy. Hãy dọn dẹp và đóng cửa.', 'info');
    }
    if (G().closing) {
      for (const c of sim.customers) {
        if (c.state !== 'seated') continue;
        if (!c.waitingDrink) {
          if (Math.random() < dt * 0.4) CustomerSystem.leave(c);
        } else if (!sim.craftQueue.some((j) => j.uid === c.uid) && Math.random() < dt * 0.12) {
          // last call: an order nobody is making yet is cancelled, otherwise the shop could never finish closing
          CustomerSystem.leave(c, 'về vì quán đã đóng cửa, chưa kịp uống.');
        }
      }
      if (m >= CLOSE_AT + 25) this.endNight(true);
    }
  },

  checkThresholds() {
    const s = G();
    if (s.heat >= 100 && !s.closing) {
      setG({ closing: true, closedEarly: true });
      toast('Neighborhood Heat 100: quán bị yêu cầu đóng cửa sớm!', 'bad');
      logTonight('Bị yêu cầu đóng cửa sớm vì quá ồn.', 'bad');
    }
    if (s.vibe <= 20 && s.minute > 60 && Math.random() < 0.08) {
      const c = sim.customers.find((x) => x.state === 'seated' && !x.waitingDrink);
      if (c) CustomerSystem.leave(c, 'thấy chán, bỏ về.');
    }
  },

  closingChecklist() {
    const s = G();
    const guests = sim.customers.filter((c) => c.state !== 'gone' && !c.isNeighbor).length;
    return [
      { id: 'guests', label: 'Tiễn khách cuối cùng', done: guests === 0 },
      { id: 'tables', label: 'Dọn sạch bàn', done: s.dirtyTables.length === 0 },
      { id: 'speakers', label: 'Tắt loa', done: !s.setup.speakers },
      { id: 'neon', label: 'Tắt neon', done: !s.setup.neon },
      { id: 'fans', label: 'Tắt quạt', done: !s.setup.fans },
      { id: 'door', label: 'Kéo cửa kính', done: s.setup.doorOpen < 0.05 },
    ];
  },

  canEndNight(): boolean {
    const s = G();
    return (s.closing || s.minute >= CLOSE_AT) && this.closingChecklist().every((c) => c.done);
  },

  /** Begin closing early (player decision, after 00:00). */
  closeEarly() {
    const s = G();
    if (s.minute < 270) {
      toast('Chưa tới 00:00, đóng cửa bây giờ thì phí cả đêm.', 'bad');
      return;
    }
    setG({ closing: true });
    toast('Bắt đầu dọn quán.', 'info');
  },

  endNight(forced = false) {
    const s = G();
    if (s.phase !== 'playing') return;
    if (forced) {
      const missing = this.closingChecklist().filter((c) => !c.done).length;
      if (missing) {
        setG((st) => ({ energy: clamp(st.energy - 10), reputation: clamp(st.reputation - 1) }));
        logTonight('Đóng cửa vội vàng, thiết bị chưa tắt hết.', 'bad');
      }
    }
    sim.customers.forEach((c) => c.state !== 'gone' && c.state !== 'leaving' && CustomerSystem.leave(c));
    EconomySystem.closeBooks();
    const after = G();
    const L = after.ledger;
    const avgSat = L.satisfactionCount ? L.satisfactionSum / L.satisfactionCount : after.satisfaction;
    const repDelta = (avgSat - 55) / 7 - L.complaints * 1.5 - L.leftAngry * 0.6 + Math.min(4, L.served / 12) - (after.closedEarly ? 4 : 0);
    const dayIdentity = L.identityMinutes + L.commercialMinutes > 0 ? (100 * L.identityMinutes) / (L.identityMinutes + L.commercialMinutes) : 55;
    const identity = clamp(after.identityScore * 0.7 + dayIdentity * 0.3 - (after.flags.includes('kai_commercial') && weekdayOf(after.day) === 4 ? 3 : 0));
    const expenses = L.expenses.reduce((a, e) => a + e.amount, 0);
    setG((st) => ({
      reputation: clamp(st.reputation + repDelta),
      identityScore: identity,
      negativeDays: st.money < 0 ? st.negativeDays + 1 : 0,
      dayHistory: [...st.dayHistory, { day: st.day, revenue: L.revenue + L.tips, expenses, customers: L.customers, satisfaction: Math.round(avgSat), identity: Math.round(identity), heat: Math.round(L.maxHeat) }],
      phase: 'report',
      panel: null,
      closing: false,
      activeEvent: null,
      activeDialogue: null,
    }));
    AudioEngine.setEnvironment({ speakers: false, fans: false });
    CustomerSystem.clearAll();
    SaveSystem.save(G().slot, true);
  },

  /** From the report screen. */
  nextDay() {
    const s = G();
    if (s.negativeDays >= 2) return this.startEnding('dong_cua');
    if (s.day >= s.seasonLength) return this.startEnding(decideEnding(s));
    setG((st) => ({ day: st.day + 1, energy: clamp(st.energy + 70), phase: 'playing', speed: st.speed || 1 }));
    this.startNight();
    SaveSystem.save(G().slot, true);
    toast(`Ngày ${G().day} — ${WEEKDAY_VN[weekdayOf(G().day)]}`, 'info');
  },

  startEnding(id: EndingId) {
    resetSim();
    setG((s) => ({ customersVersion: s.customersVersion + 1 }));
    const e = ENDINGS[id];
    setG({ phase: 'ending', endingId: id, panel: null, minute: id === 'dong_cua' ? 320 : 300, setup: { ...initialSetup(), doorOpen: id === 'dong_cua' ? 1 : 1, neon: true, fans: true, speakers: true, disco: id === 'hoa_tan', record: e.preset } });
    sim.doorTarget = 1;
    sim.cutscene = { kind: id, t: 0 };
    MixerController.applyPreset(e.preset, false);
    AudioEngine.setEnvironment({ speakers: true, fans: true, outage: false });
    if (id === 'tan_so_0') ['linh', 'bac_tu', 'nam', 'minh', 'an', 'thao', 'huy'].forEach((c, i) => this.seatInstantly(c, [0, 1, 6, 3, 4, 5, 2][i]));
    if (id === 'hoa_tan') for (let i = 0; i < 8; i++) this.seatInstantly('walkin', i);
    SaveSystem.save(G().slot, true);
  },

  backToMenu() {
    if (G().phase === 'online') LoungeSystem.leave();
    // only a real game is saved: Free Mix / Online start from a blank state and must not overwrite the player's slot
    const ph = G().phase;
    if (ph === 'playing' || ph === 'report' || ph === 'ending') SaveSystem.save(G().slot, true);
    resetSim();
    setG({ phase: 'menu', panel: null, activeDialogue: null, activeEvent: null, paused: false, customersVersion: G().customersVersion + 1 });
    AudioEngine.setEnvironment({ speakers: true });
    MixerController.applyPreset('vietnamese_coffee', false);
  },
};
