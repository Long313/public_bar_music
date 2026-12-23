import type { ActiveEvent, Customer } from '../types';
import { G, setG, clamp, toast, logTonight, hasUpgrade, addFlags } from '../stores/gameStore';
import { DAY_THEMES, weekdayOf } from '../data/world';
import { sim } from '../gameplay/sim';
import { CustomerSystem } from '../systems/CustomerSystem';
import { WeatherSystem } from '../systems/WeatherSystem';
import { EconomySystem } from '../systems/EconomySystem';
import { MixerController } from '../audio/MixerController';
import { AudioEngine } from '../audio/AudioEngine';

interface Choice {
  id: string;
  label: string;
  hint?: string;
  run: () => string | void; // returns outcome text
}

interface EventDef {
  id: string;
  title: string;
  desc: () => string;
  perHour: number; // base chance per game hour
  window: [number, number];
  cooldown?: number; // nights between repeats
  can: () => boolean;
  start?: () => Partial<ActiveEvent> | void;
  choices: () => Choice[];
  duration?: number; // game minutes the event stays "on" (environment changes)
  end?: () => void;
  countdown?: number; // real seconds before auto-resolve (patrol)
  autoResolve?: () => string | void;
}

const seatedWalkin = (): Customer | undefined => sim.customers.find((c) => c.state === 'seated' && c.defId === 'walkin');
const tuNpc = () => sim.customers.find((c) => c.isNeighbor);

function neighborOut(): void {
  if (tuNpc()) return;
  const c = CustomerSystem.makeCustomer('bac_tu', { state: 'npc', isNeighbor: true, name: 'Bác Tư' });
  c.pos = { x: -6.2, z: 0.35 };
  c.y = 0.15;
  c.path = [{ x: -5.2, z: 1.25 }];
  c.clip = 'Walk';
  sim.customers.push(c);
  setG((s) => ({ customersVersion: s.customersVersion + 1 }));
}

function neighborIn(): void {
  const c = tuNpc();
  if (!c) return;
  c.path = [{ x: -6.2, z: 0.35 }];
  c.state = 'leaving';
  c.clip = 'Walk';
}

const EVENTS: EventDef[] = [
  {
    id: 'rain', title: 'Mưa rào bất ngờ', perHour: 0.35, window: [40, 280],
    desc: () => (hasUpgrade('raincover') ? 'Trời đổ mưa. May mà có mái che mưa, khách vẫn ngồi yên.' : 'Mưa đổ ào xuống vỉa hè. Khách ngồi ngoài bắt đầu nhìn trời.'),
    can: () => G().weather.rain < 0.2,
    start: () => WeatherSystem.startRain(0.75),
    choices: () => [
      { id: 'cover', label: 'Kéo ghế vào hiên', hint: '-10 năng lượng', run: () => { setG((s) => ({ energy: clamp(s.energy - 10) })); sim.customers.forEach((c) => (c.satisfaction = clamp(c.satisfaction + 8))); return 'Khách được kéo vào hiên, ai cũng cảm ơn.'; } },
      { id: 'music', label: 'Đổi sang Rainy Sidewalk', hint: 'Nhạc hợp mưa', run: () => { MixerController.applyPreset('rainy_sidewalk'); sim.tempVibe += 8; return 'Tiếng mưa hòa vào nhạc. Không ai muốn về.'; } },
      { id: 'ignore', label: 'Kệ mưa', run: () => 'Vài bàn ướt áo, lục tục ra về.' },
    ],
  },
  {
    id: 'power', title: 'Mất điện', perHour: 0.18, window: [60, 290], cooldown: 2, duration: 22,
    desc: () => 'Phụt! Cả dãy phố tối om. Chỉ còn đèn đường cam và loa dự phòng chạy pin.',
    can: () => !G().outage,
    start: () => { setG({ outage: true }); AudioEngine.setEnvironment({ outage: true }); },
    choices: () => [
      { id: 'acoustic', label: 'Chơi nhạc acoustic', hint: 'Guitar mộc, Vibe +', run: () => { setG({ acoustic: true }); AudioEngine.setEnvironment({ acoustic: true }); sim.tempVibe += 12; addFlags(['played_acoustic']); return 'Long ôm đàn ra vỉa hè. Cả phố như nghiêng tai lắng nghe.'; } },
      { id: 'candle', label: 'Thắp nến, chờ có điện', hint: '-30k', run: () => { setG((s) => ({ money: s.money - 30000 })); sim.customers.forEach((c) => (c.satisfaction = clamp(c.satisfaction + 4))); return 'Ánh nến lung linh trên bàn inox.'; } },
      { id: 'close', label: 'Đóng cửa sớm', run: () => { setG({ closing: true, closedEarly: true }); return 'Quán đóng cửa sớm vì mất điện.'; } },
    ],
    end: () => { setG({ outage: false, acoustic: false }); AudioEngine.setEnvironment({ outage: false, acoustic: false }); toast('Có điện lại rồi!', 'good'); },
  },
  {
    id: 'complaint', title: 'Hàng xóm phàn nàn', perHour: 2.4, window: [60, 330],
    desc: () => '“Mấy giờ rồi mà còn mở nhạc to vậy hả?” — Bác Tư đứng trước cửa cuốn, tay chống nạnh.',
    can: () => G().heat > 58,
    start: () => { neighborOut(); setG((s) => ({ ledger: { ...s.ledger, complaints: s.ledger.complaints + 1 } })); },
    choices: () => [
      { id: 'sorry', label: 'Xin lỗi, giảm âm lượng', hint: 'Heat -20', run: () => { MixerController.setMaster({ volume: G().mix.master.volume * 0.7, bass: Math.min(G().mix.master.bass, 0) }); setG((s) => ({ heat: clamp(s.heat - 20) })); CustomerSystem.changeAffinity('bac_tu', 3); neighborIn(); return 'Bác Tư gật đầu, quay vào nhà.'; } },
      { id: 'tea', label: 'Mời bác ly trà chanh', hint: 'Heat -12, Bác Tư +', run: () => { setG((s) => ({ heat: clamp(s.heat - 12), money: s.money - 9000 })); CustomerSystem.changeAffinity('bac_tu', 6); neighborIn(); return 'Bác nhận ly trà: “Lần này thôi đó.”'; } },
      { id: 'argue', label: 'Giải thích & giữ nguyên', hint: 'Heat +10', run: () => { setG((s) => ({ heat: clamp(s.heat + 10), reputation: clamp(s.reputation - 2) })); CustomerSystem.changeAffinity('bac_tu', -8); neighborIn(); return 'Bác Tư bực bội đóng sầm cửa.'; } },
    ],
  },
  {
    id: 'patrol', title: 'Xe tuần tra!', perHour: 6, window: [90, 330], countdown: 5,
    desc: () => 'Ánh đèn xanh đỏ nhấp nháy cuối đường. 5 giây để giảm âm lượng và tắt bass!',
    can: () => G().heat > 80,
    start: () => { setG({ patrol: 1 }); AudioEngine.sfxPlay('patrol'); },
    choices: () => [
      { id: 'down', label: 'Giảm âm lượng & tắt bass', hint: 'Tự động kéo master và bass', run: () => { MixerController.setMaster({ volume: 0.25, bass: -6 }); MixerController.setChannel('bass', { mute: true }); return undefined; } },
      { id: 'silent', label: 'Chuyển Silent Frequency', run: () => { MixerController.applyPreset('silent_frequency'); return undefined; } },
    ],
    autoResolve: () => {
      const a = sim.analysis;
      setG({ patrol: 0 });
      if (a.loudness < 0.38 && a.bass < 0.35) {
        setG((s) => ({ heat: clamp(s.heat - 28) }));
        addFlags(['patrol_handled']);
        return 'Xe tuần tra chạy chậm qua… rồi đi tiếp. Phù!';
      }
      setG((s) => ({ heat: clamp(s.heat + 18), reputation: clamp(s.reputation - 4) }));
      if (G().heat >= 95) {
        setG({ closing: true, closedEarly: true });
        return 'Tổ tuần tra lập biên bản, yêu cầu quán đóng cửa sớm.';
      }
      return 'Tổ tuần tra dừng lại nhắc nhở. Một lần nữa là phải đóng cửa.';
    },
  },
  {
    id: 'friends', title: 'Khách gọi thêm bạn', perHour: 0.5, window: [50, 250],
    desc: () => '“Tụi bạn em tới liền nè anh, còn chỗ không?” — một vị khách vừa gọi thêm hội bạn.',
    can: () => !!seatedWalkin() && CustomerSystem.freeSeat() >= 0,
    choices: () => [
      { id: 'yes', label: 'Ghép bàn cho cả nhóm', run: () => { for (let i = 0; i < 3; i++) setTimeout(() => CustomerSystem.spawn('walkin'), i * 1200); sim.tempVibe += 6; return 'Cả nhóm kéo tới, vỉa hè rộn ràng hẳn.'; } },
      { id: 'no', label: 'Xin lỗi, hết chỗ rồi', run: () => { const c = seatedWalkin(); if (c) c.satisfaction = clamp(c.satisfaction - 12); return 'Vị khách hơi tiu nghỉu.'; } },
    ],
  },
  {
    id: 'dj_late', title: 'DJ khách mời đến trễ', perHour: 3, window: [25, 70],
    desc: () => 'Kai nhắn: “Kẹt xe Lê Văn Sỹ anh ơi, trễ 30 phút!”',
    can: () => weekdayOf(G().day) === 4 && G().guestDJ === 'kai' && !sim.staff.kai.active,
    start: () => { sim.staff.kai.busyUntil = G().minute + 30; },
    choices: () => [
      { id: 'self', label: 'Long tự lên deck', hint: '-10 năng lượng', run: () => { setG((s) => ({ energy: clamp(s.energy - 10) })); return 'Long đeo tai nghe, giữ nhịp chờ Kai.'; } },
      { id: 'playlist', label: 'Mở playlist chờ', run: () => { sim.tempVibe -= 8; return 'Playlist chờ hơi nhạt, khách lướt điện thoại.'; } },
      { id: 'call', label: 'Gọi điện hối', run: () => { sim.staff.kai.busyUntil = G().minute + 15; CustomerSystem.changeAffinity('kai', -3); return 'Kai: “Dạ dạ em chạy bay qua liền!”'; } },
    ],
  },
  {
    id: 'speaker', title: 'Loa bị lỗi', perHour: 0.3, window: [45, 300], cooldown: 2,
    desc: () => 'Loa phải rè rè rồi tắt phụt từng đợt. Có lẽ lỏng jack hoặc đứt dây.',
    can: () => G().setup.speakers && (!hasUpgrade('speakers') || Math.random() < 0.3),
    start: () => { sim.speakerGlitch = 999; },
    choices: () => {
      const nam = sim.customers.find((c) => c.defId === 'nam' && c.state === 'seated');
      const list: Choice[] = [
        { id: 'fix', label: 'Tự sửa', hint: '-15 năng lượng, 60%', run: () => { setG((s) => ({ energy: clamp(s.energy - 15) })); if (Math.random() < 0.6) { sim.speakerGlitch = 0; return 'Long chỉnh lại jack. Loa chạy ngon lành.'; } sim.speakerGlitch = 60; return 'Sửa tạm được, chắc còn chập chờn thêm một lúc.'; } },
        { id: 'cable', label: 'Thay dây mới (150k)', run: () => { setG((s) => ({ money: s.money - 150000, ledger: { ...s.ledger, expenses: [...s.ledger.expenses, { label: 'Dây loa mới', amount: 150000 }] } })); sim.speakerGlitch = 0; return 'Dây mới, tiếng sạch hẳn.'; } },
      ];
      if (nam && G().flags.includes('nam_engineer')) list.unshift({ id: 'nam', label: 'Nhờ Nam xem giúp', hint: 'Nam +', run: () => { sim.speakerGlitch = 0; CustomerSystem.changeAffinity('nam', 6); addFlags(['nam_fixed_speaker']); return 'Nam cúi xuống sau loa ba phút. “Xong. Hàn lại mối nối thôi.”'; } });
      return list;
    },
  },
  {
    id: 'ice', title: 'Hết đá', perHour: 99, window: [30, 320],
    desc: () => 'Thùng đá trống trơn. Cà phê đá mà không có đá thì…',
    can: () => G().inventory.da < 2,
    choices: () => [
      { id: 'buy', label: 'Gọi đá gấp (giá x2)', hint: '-60k', run: () => { EconomySystem.buyStock('da', 1, 2); return 'Xe đá tới sau mười phút.'; } },
      { id: 'run', label: 'Chạy qua tạp hóa', hint: '-12 năng lượng', run: () => { setG((s) => ({ energy: clamp(s.energy - 12), money: s.money - 35000, inventory: { ...s.inventory, da: s.inventory.da + 25 } })); return 'Long ôm hai bịch đá chạy về, mồ hôi nhễ nhại.'; } },
      { id: 'none', label: 'Phục vụ ít đá', run: () => { setG((s) => ({ inventory: { ...s.inventory, da: s.inventory.da + 10 } })); sim.customers.forEach((c) => (c.satisfaction = clamp(c.satisfaction - 6))); return 'Khách nhăn mặt nhưng vẫn uống.'; } },
    ],
  },
  {
    id: 'fan', title: 'Quạt bị hỏng', perHour: 0.25, window: [40, 280], cooldown: 3,
    desc: () => 'Quạt cây bên trái kêu cạch cạch rồi đứng im. Trời Sài Gòn oi bức.',
    can: () => G().setup.fans && !hasUpgrade('fans') && !sim.fanBroken,
    start: () => { sim.fanBroken = true; AudioEngine.setEnvironment({ fans: false }); },
    choices: () => [
      { id: 'repair', label: 'Sửa quạt (50k)', run: () => { setG((s) => ({ money: s.money - 50000 })); sim.fanBroken = false; AudioEngine.setEnvironment({ fans: true }); return 'Thay tụ quạt, cánh quay vù vù trở lại.'; } },
      { id: 'later', label: 'Để mai tính', run: () => 'Khách quạt tay bằng menu.' },
    ],
  },
  {
    id: 'phone', title: 'Khách để quên điện thoại', perHour: 0.35, window: [80, 320],
    desc: () => 'Một chiếc điện thoại nằm trên bàn vừa trống. Màn hình sáng: “Mẹ gọi”.',
    can: () => G().ledger.served > 3,
    choices: () => [
      { id: 'keep', label: 'Giữ lại chờ khách quay lại', run: () => { addFlags(['kept_phone']); const day = G().day; const slot = G().slot; setTimeout(() => { const st = G(); if (st.phase !== 'playing' || st.day !== day || st.slot !== slot) return; setG((s) => ({ reputation: clamp(s.reputation + 3) })); toast('Khách quay lại lấy điện thoại, cảm ơn rối rít. Uy tín +3', 'good'); }, 20000); return 'Long cất điện thoại vào ngăn quầy.'; } },
      { id: 'chase', label: 'Đuổi theo trả', hint: '-8 năng lượng', run: () => { setG((s) => ({ energy: clamp(s.energy - 8), reputation: clamp(s.reputation + 4) })); return 'Long chạy tới đầu hẻm, trả kịp. Khách hứa quay lại.'; } },
    ],
  },
  {
    id: 'guitar', title: 'Khách chơi guitar', perHour: 0.4, window: [90, 310],
    desc: () => 'Một vị khách lấy cây guitar từ bao lưng ra, khẽ dạo vài hợp âm.',
    can: () => !!seatedWalkin(),
    start: () => { const c = seatedWalkin(); if (c) { c.clip = 'PlayGuitar'; c.clipTimer = 60; } },
    choices: () => [
      { id: 'invite', label: 'Giảm nhạc, mời chơi tiếp', hint: 'Vibe +, Heat -', run: () => { MixerController.setMaster({ volume: G().mix.master.volume * 0.6 }); sim.tempVibe += 12; setG((s) => ({ heat: clamp(s.heat - 6) })); addFlags(['street_guitar']); return 'Cả vỉa hè hát theo một bài Trịnh.'; } },
      { id: 'treat', label: 'Mời một ly', run: () => { setG((s) => ({ money: s.money - 15000, reputation: clamp(s.reputation + 2) })); return 'Người chơi đàn nâng ly cảm ơn.'; } },
      { id: 'keep', label: 'Giữ nhạc của quán', run: () => { const c = sim.customers.find((x) => x.clip === 'PlayGuitar'); if (c) c.clipTimer = 0; return 'Vị khách cất đàn.'; } },
    ],
  },
  {
    id: 'old_friend', title: 'Một vị khách cũ quay lại', perHour: 0.3, window: [60, 260], cooldown: 7,
    desc: () => 'Một chiếc xe ôm dừng trước quán. Người đàn ông nheo mắt nhìn biển hiệu rồi cười lớn.',
    can: () => !sim.customers.some((c) => c.defId === 'phong') && CustomerSystem.freeSeat() >= 0,
    start: () => { CustomerSystem.spawn('phong'); },
    choices: () => [{ id: 'ok', label: 'Ra chào chú', run: () => 'Chú Phong đã ngồi xuống. Bấm vào chú để trò chuyện.' }],
  },
  {
    id: 'crowd', title: 'Đêm quá đông khách', perHour: 0.4, window: [90, 240], cooldown: 1,
    desc: () => 'Một nhóm đông vừa xem review trên mạng kéo tới. Vỉa hè chật cứng.',
    can: () => G().reputation > 35,
    choices: () => [
      { id: 'all', label: 'Nhận hết, mở toang cửa', hint: 'Doanh thu + / Heat +', run: () => { for (let i = 0; i < 5; i++) setTimeout(() => CustomerSystem.spawn('walkin'), i * 900); setG((s) => ({ setup: { ...s.setup, doorOpen: 1 } })); sim.doorTarget = 1; sim.tempHeat += 6; return 'Quán chật kín. Long chạy như con thoi.'; } },
      { id: 'takeaway', label: 'Ưu tiên mang đi', run: () => { for (let i = 0; i < 3; i++) setTimeout(() => CustomerSystem.spawnTakeaway(), i * 1500); return 'Ba xe máy dừng chờ lấy nước mang đi.'; } },
      { id: 'limit', label: 'Giới hạn khách', run: () => { sim.tempVibe += 3; return 'Giữ được không khí của khách quen.'; } },
    ],
  },
  {
    id: 'stuck_rain', title: 'Mưa lớn, khách không thể về', perHour: 1.2, window: [230, 320],
    desc: () => 'Mưa trắng trời. Mấy bàn khách đứng nép dưới mái hiên, không ai về được.',
    can: () => G().weather.rain > 0.55,
    start: () => { sim.customers.forEach((c) => (c.stayUntil = Math.max(c.stayUntil, G().minute + 40))); },
    choices: () => [
      { id: 'inside', label: 'Mời khách vào trong trú mưa', hint: 'Uy tín +5', run: () => { setG((s) => ({ reputation: clamp(s.reputation + 5), energy: clamp(s.energy - 6) })); sim.tempVibe += 6; return 'Quán nhỏ chật người, nhưng ấm.'; } },
      { id: 'tea', label: 'Pha trà gừng miễn phí', hint: '-50k', run: () => { setG((s) => ({ money: s.money - 50000 })); sim.customers.forEach((c) => (c.satisfaction = clamp(c.satisfaction + 12))); return 'Mùi gừng thơm lẫn mùi mưa.'; } },
      { id: 'keep', label: 'Giữ nguyên', run: () => 'Khách đợi mưa tạnh trong im lặng.' },
    ],
  },
  {
    id: 'celebrity', title: 'Một người nổi tiếng ghé quán', perHour: 0.12, window: [120, 280], cooldown: 10,
    desc: () => 'Cô gái đội mũ, khẩu trang kín mặt… Là ca sĩ Mây! Vài người bắt đầu xì xào.',
    can: () => G().reputation > 40 && !sim.customers.some((c) => c.defId === 'may') && CustomerSystem.freeSeat() >= 0,
    start: () => { CustomerSystem.spawn('may'); },
    choices: () => [
      { id: 'privacy', label: 'Giữ kín cho cô ấy', hint: 'Uy tín +4', run: () => { setG((s) => ({ reputation: clamp(s.reputation + 4) })); addFlags(['may_privacy']); return 'Mây gật đầu cảm ơn từ xa.'; } },
      { id: 'story', label: 'Đăng story quảng bá quán', hint: 'Khách + / bản sắc -', run: () => { setG((s) => ({ reputation: clamp(s.reputation + 8), identityScore: clamp(s.identityScore - 5) })); addFlags(['may_story']); sim.spawnAcc += 3; return 'Story được chia sẻ chóng mặt. Mây hơi khó chịu.'; } },
    ],
  },
];

export const EVENT_MAP = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
export const EVENT_COUNT = EVENTS.length;

function lastDayOf(id: string): number | undefined {
  const h = G().eventHistory;
  for (let i = h.length - 1; i >= 0; i--) if (h[i].id === id) return h[i].day;
  return undefined;
}

let activeDef: EventDef | null = null;
let countdownLeft = 0;
let envEndsAt = -1;
let envDef: EventDef | null = null;

export const EventSystem = {
  resetNight() {
    activeDef = null;
    envDef = null;
    envEndsAt = -1;
    setG({ activeEvent: null, patrol: 0 });
  },

  trigger(id: string) {
    const def = EVENT_MAP[id];
    if (!def || G().activeEvent) return;
    const s = G();
    activeDef = def;
    def.start?.();
    const choices = def.choices().map((c) => ({ id: c.id, label: c.label, hint: c.hint }));
    const ev: ActiveEvent = { id, title: def.title, desc: def.desc(), startedAt: s.minute, endsAt: s.minute + (def.duration ?? 0), choices, countdown: def.countdown };
    countdownLeft = def.countdown ?? 0;
    if (def.duration) {
      envDef = def;
      envEndsAt = s.minute + def.duration;
    }
    sim.lastEventAt = s.minute;
    setG((st) => ({ activeEvent: ev, eventHistory: [...st.eventHistory, { day: st.day, id, t: st.minute }] }));
    logTonight(`Sự kiện: ${def.title}`, 'info');
    AudioEngine.sfxPlay(id === 'patrol' ? 'patrol' : 'page');
  },

  choose(choiceId: string) {
    const def = activeDef;
    if (!def) return;
    const choice = def.choices().find((c) => c.id === choiceId);
    const out = choice?.run();
    if (def.countdown) {
      // patrol: choice only prepares; the result comes when the countdown ends
      setG((s) => ({ activeEvent: s.activeEvent ? { ...s.activeEvent, choices: [], desc: 'Đã xử lý. Chờ xem phản ứng…' } : null }));
      return;
    }
    this.close(out ?? undefined, choiceId);
  },

  close(outcome?: string, choiceId?: string) {
    if (outcome) {
      toast(outcome, /bực|biên bản|ướt|tiu nghỉu|nhăn|nhạt|khó chịu/.test(outcome) ? 'bad' : 'good');
      logTonight(outcome);
    }
    setG((s) => {
      const hist = [...s.eventHistory];
      if (hist.length) hist[hist.length - 1] = { ...hist[hist.length - 1], outcome: choiceId ?? outcome };
      return { activeEvent: null, eventHistory: hist };
    });
    activeDef = null;
  },

  /** real-time tick (for countdowns) */
  frameTick(dt: number) {
    const ev = G().activeEvent;
    if (!ev || !activeDef?.countdown) return;
    countdownLeft -= dt;
    setG({ activeEvent: { ...ev, countdown: Math.max(0, countdownLeft) }, patrol: 1 });
    if (countdownLeft <= 0) {
      const out = activeDef.autoResolve?.();
      this.close(out ?? undefined);
    }
  },

  minuteTick() {
    const s = G();
    if (envDef && s.minute >= envEndsAt) {
      envDef.end?.();
      envDef = null;
    }
    if (s.activeEvent || s.activeDialogue || s.closing) return;
    // unanswered events auto-dismiss after 12 game minutes
    if (s.minute < 30) return;
    const theme = DAY_THEMES[weekdayOf(s.day)];
    const sinceLast = s.minute - sim.lastEventAt;
    const candidates: { def: EventDef; p: number }[] = [];
    for (const def of EVENTS) {
      if (s.minute < def.window[0] || s.minute > def.window[1]) continue;
      const urgent = def.id === 'patrol' || def.id === 'complaint' || def.id === 'ice';
      const lastDay = lastDayOf(def.id);
      if (lastDay !== undefined) {
        if (lastDay === s.day && !urgent) continue;
        if (def.cooldown && lastDay !== s.day && s.day - lastDay < def.cooldown) continue;
      }
      if (!urgent && sinceLast < 25) continue;
      if (urgent && sinceLast < 8) continue;
      if (!def.can()) continue;
      const w = theme.eventWeights[def.id] ?? 1;
      candidates.push({ def, p: (def.perHour / 60) * w });
    }
    for (const c of candidates.sort(() => Math.random() - 0.5)) {
      if (Math.random() < c.p) {
        this.trigger(c.def.id);
        return;
      }
    }
  },

  /** Dismiss stale non-urgent events so the player isn't blocked. */
  autoDismiss() {
    const ev = G().activeEvent;
    if (!ev || ev.countdown !== undefined) return;
    if (G().minute - ev.startedAt > 14) {
      const def = activeDef;
      const last = def?.choices().slice(-1)[0];
      this.close(last?.run() ?? undefined, last?.id);
    }
  },
};
