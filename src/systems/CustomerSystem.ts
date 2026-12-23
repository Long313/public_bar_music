import type { ClipName, Customer, DrinkId, Expression, Vec2 } from '../types';
import { CHARACTER_MAP, WALKIN_NAMES } from '../data/characters';
import { DAY_THEMES, OPEN_AT, weekdayOf } from '../data/world';
import { RECIPES, RECIPE_MAP } from '../data/menu';
import { sim } from '../gameplay/sim';
import { G, setG, clamp, hasUpgrade, logTonight, toast } from '../stores/gameStore';
import { musicFit } from '../audio/mixMath';
import { DialogueSystem } from './DialogueSystem';
import { OUTDOOR_Z, rainClip } from './AnimationSystem';
import { EconomySystem } from './EconomySystem';

const WALK_SPEED = 0.9; // m/s, matches the Walk clip stride (no foot sliding)
const ROAD_Z = 4.7;
const LANE_Z = 3.28;
const PATIENCE_MIN = 38; // game minutes until patience hits 0

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function bumpVersion() {
  setG((s) => ({ customersVersion: s.customersVersion + 1 }));
}

export const CustomerSystem = {
  seatCount(): number {
    return hasUpgrade('table') ? 10 : 8;
  },

  occupiedSeats(): Set<number> {
    const set = new Set<number>();
    for (const c of sim.customers) if (c.seat >= 0 && c.state !== 'gone') set.add(c.seat);
    return set;
  },

  freeSeat(prefer?: number[]): number {
    const occ = this.occupiedSeats();
    const dirty = new Set(G().dirtyTables);
    const n = this.seatCount();
    const ok = (i: number) => i < n && !occ.has(i) && !dirty.has(i);
    if (prefer) for (const p of prefer) if (ok(p)) return p;
    const free: number[] = [];
    for (let i = 0; i < n; i++) if (ok(i)) free.push(i);
    return free.length ? free[Math.floor(Math.random() * free.length)] : -1;
  },

  /** Decide which regulars come tonight and when. */
  planNight() {
    const s = G();
    const wd = weekdayOf(s.day);
    sim.regularsTonight = [];
    for (const id of ['nam', 'linh', 'minh', 'an', 'huy', 'thao', 'bac_tu']) {
      const def = CHARACTER_MAP[id];
      if (!def.schedule.includes(wd)) continue;
      const rel = s.relationships[id];
      let chance = def.chance;
      if (rel.affinity < -30) chance *= 0.3;
      else if (rel.affinity < -10) chance *= 0.65;
      if (s.flags.includes(`${id}_gone`)) chance = 0;
      if (Math.random() > chance) continue;
      const at = rand(def.arrival[0], def.arrival[1]);
      sim.regularsTonight.push({ id, at: Math.max(OPEN_AT + 2, at), spawned: false });
    }
    // Minh & An arrive together
    const minh = sim.regularsTonight.find((r) => r.id === 'minh');
    const an = sim.regularsTonight.find((r) => r.id === 'an');
    if (minh && an) an.at = minh.at + 1.5;
    sim.regularsTonight.sort((a, b) => a.at - b.at);
  },

  makeCustomer(defId: string, opts: Partial<Customer> = {}): Customer {
    const def = CHARACTER_MAP[defId] ?? CHARACTER_MAP.walkin;
    const s = G();
    const theme = DAY_THEMES[weekdayOf(s.day)];
    const side = Math.random() < 0.5 ? -1 : 1;
    const uid = sim.uid++;
    let prefGenres = def.favoriteGenres;
    if (defId === 'walkin') {
      // walk-ins follow the weekday's taste
      const entries = Object.entries(theme.genreBias).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
      prefGenres = [entries[0][0], entries[Math.floor(Math.random() * Math.min(3, entries.length))][0]] as Customer['prefGenres'];
    }
    return {
      uid,
      defId,
      name: defId === 'walkin' ? WALKIN_NAMES[uid % WALKIN_NAMES.length] : def.name,
      appearanceKey: defId === 'walkin' ? `walkin_${uid % 8}` : defId,
      state: 'arriving',
      seat: -1,
      pos: { x: side * rand(14, 16), z: ROAD_Z + rand(-0.15, 0.15) },
      y: 0,
      yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2,
      path: [],
      patience: 100,
      satisfaction: 62 + (s.relationships[defId]?.affinity ?? 0) * 0.15,
      order: null,
      orderAt: 0,
      waitingDrink: false,
      drinkLeft: 0,
      drinks: 0,
      spent: 0,
      stayUntil: 0,
      mood: 'neutral',
      clip: 'Walk',
      clipTimer: 0,
      dialogueId: null,
      talked: false,
      prefGenres,
      loudnessPref: defId === 'walkin' ? rand(0.35, 0.75) : def.loudnessPref,
      sugarPref: def.sugarPref,
      noiseSensitivity: def.noiseSensitivity,
      arrivedAt: s.minute,
      ...opts,
    };
  },

  spawn(defId: string, opts: Partial<Customer> = {}): Customer | null {
    const s = G();
    // delayed spawns (event timeouts) must not leak into the report screen, the menu or a closing shop
    if (s.closing || s.phase !== 'playing') return null;
    const c = this.makeCustomer(defId, opts);
    const prefer = defId === 'linh' ? [0, 2] : defId === 'nam' ? [6, 5, 7] : defId === 'minh' ? [3, 4] : defId === 'an' ? [4, 3] : defId === 'bac_tu' ? [0, 1] : undefined;
    const seat = this.freeSeat(prefer);
    c.seat = seat;
    if (seat >= 0) this.routeToSeat(c);
    else {
      c.state = 'queue';
      c.path = [{ x: rand(-3, 3), z: ROAD_Z - 0.2 }];
    }
    sim.customers.push(c);
    setG((st) => ({ ledger: { ...st.ledger, customers: st.ledger.customers + 1 } }));
    if (defId !== 'walkin') {
      const rel = s.relationships[defId];
      if (rel) setG((st) => ({ relationships: { ...st.relationships, [defId]: { ...rel, visits: rel.visits + 1, lastVisitDay: st.day } } }));
      logTonight(`${c.name} ghé quán.`, 'info');
    }
    bumpVersion();
    return c;
  },

  spawnTakeaway() {
    if (G().closing || G().phase !== 'playing') return;
    const c = this.makeCustomer('walkin', { onBike: true, state: 'takeaway' });
    if (G().weather.rain > 0.22) c.appearanceKey += '~coat'; // riders pull on a poncho in the rain
    c.pos = { x: -16, z: 5.3 };
    c.y = 0;
    c.yaw = Math.PI / 2;
    c.path = [{ x: sim.spots.takeaway.x, z: 4.9 }];
    c.clip = 'Ride';
    c.name = 'Khách mua mang đi';
    sim.customers.push(c);
    setG((st) => ({ ledger: { ...st.ledger, customers: st.ledger.customers + 1 } }));
    bumpVersion();
  },

  routeToSeat(c: Customer) {
    const seat = sim.seats[c.seat];
    c.state = 'toSeat';
    c.path = [
      { x: seat.x, z: ROAD_Z },
      { x: seat.x + (seat.z > 2.5 ? 0 : 0), z: LANE_Z },
      { x: seat.x, z: seat.z },
    ];
    // if already on the sidewalk skip the road waypoint
    if (c.pos.z < 4.1) c.path.shift();
  },

  leave(c: Customer, reason?: string) {
    if (c.state === 'leaving' || c.state === 'gone') return;
    c.leaveReason = reason;
    if (c.onBike) {
      c.state = 'leaving';
      c.path = [{ x: 18, z: 5.3 }];
      c.clip = 'Ride';
      return;
    }
    const side = c.pos.x < 0 ? -1 : 1;
    if (c.state === 'seated' || c.state === 'sittingDown') {
      c.state = 'standingUp';
      c.clip = 'StandUp';
      c.clipTimer = 1.0;
    } else {
      c.state = 'leaving';
      c.clip = 'Leave';
    }
    const seat = c.seat >= 0 ? sim.seats[c.seat] : null;
    c.path = [
      ...(seat ? [{ x: seat.x, z: LANE_Z }] : []),
      { x: (seat?.x ?? c.pos.x) + side * 0.3, z: ROAD_Z },
      { x: side * 16, z: ROAD_Z },
    ];
    if (c.seat >= 0 && c.drinks > 0) setG((s) => ({ dirtyTables: Array.from(new Set([...s.dirtyTables, c.seat])) }));
    G().orders.some((o) => o.uid === c.uid) && setG((s) => ({ orders: s.orders.filter((o) => o.uid !== c.uid) }));
    const ledgerSat = c.satisfaction;
    setG((s) => ({ ledger: { ...s.ledger, satisfactionSum: s.ledger.satisfactionSum + ledgerSat, satisfactionCount: s.ledger.satisfactionCount + 1, leftAngry: s.ledger.leftAngry + (c.mood === 'angry' ? 1 : 0) } }));
    if (c.defId !== 'walkin' && c.defId !== 'may' && c.defId !== 'phong') {
      const delta = c.satisfaction >= 70 ? 3 : c.satisfaction >= 50 ? 1 : c.satisfaction < 30 ? -4 : -1;
      this.changeAffinity(c.defId, delta);
    }
    if (reason) logTonight(`${c.name} ${reason}`, c.mood === 'angry' ? 'bad' : 'info');
  },

  changeAffinity(id: string, delta: number) {
    const rel = G().relationships[id];
    if (!rel) return;
    setG((s) => ({ relationships: { ...s.relationships, [id]: { ...rel, affinity: clamp(rel.affinity + delta, -100, 100) } } }));
  },

  placeOrder(c: Customer) {
    const s = G();
    const def = CHARACTER_MAP[c.defId];
    let drink: DrinkId;
    if (c.defId !== 'walkin' && Math.random() < 0.8) drink = def.favoriteDrink;
    else {
      const theme = DAY_THEMES[weekdayOf(s.day)];
      const pool = RECIPES.filter((r) => r.price <= 45000 * theme.revenueMult + (c.onBike ? 0 : 20000));
      drink = pool[Math.floor(Math.random() * pool.length)].id;
      if (Math.random() < 0.08 + s.vibe / 900) drink = 'freq_zero';
    }
    c.order = drink;
    c.orderAt = s.minute;
    c.waitingDrink = true;
    c.patience = 100;
    setG((st) => ({ orders: [...st.orders, { uid: c.uid, drink, name: c.name, at: st.minute, takeaway: !!c.onBike }] }));
  },

  /** Deliver a drink with a quality score 0..1 */
  serve(uid: number, drink: DrinkId, quality: number) {
    const c = sim.customers.find((x) => x.uid === uid);
    if (!c || !c.waitingDrink) return false;
    const s = G();
    const wrong = c.order !== drink;
    const waitMin = s.minute - c.orderAt;
    const rel = s.relationships[c.defId]?.affinity ?? 0;
    let delta = (wrong ? -18 : 0) + (quality - 0.6) * 45 - Math.max(0, waitMin - 10) * 0.5 + rel * 0.05 + 4;
    if (hasUpgrade('vinyl') && c.prefGenres.includes('vinyl')) delta += 4;
    c.satisfaction = clamp(c.satisfaction + delta);
    c.waitingDrink = false;
    c.drinkLeft = 1;
    c.drinks++;
    const price = RECIPE_MAP[drink].price;
    const tip = EconomySystem.sellDrink(price, c.satisfaction, quality);
    c.spent += price + tip;
    setG((st) => ({ orders: st.orders.filter((o) => o.uid !== uid) }));
    if (c.onBike) {
      c.stayUntil = s.minute + 1;
    } else {
      const stay = c.defId === 'huy' ? 45 : c.defId === 'linh' || c.defId === 'nam' ? rand(70, 120) : rand(35, 80);
      c.stayUntil = Math.max(c.stayUntil, s.minute + stay);
      c.clip = 'DrinkCoffee';
      c.clipTimer = 3;
    }
    if (wrong) toast(`${c.name}: “Ủa, em gọi ${RECIPE_MAP[c.order!].name} mà…”`, 'bad');
    else if (quality > 0.85) toast(`${c.name} khen: “${RECIPE_MAP[drink].name} chuẩn vị!”`, 'good');
    return true;
  },

  musicMood(c: Customer): number {
    return musicFit(sim.analysis, c.prefGenres, c.loudnessPref);
  },

  /** per game-minute logic */
  minuteTick(dMin: number) {
    const s = G();
    const theme = DAY_THEMES[weekdayOf(s.day)];
    const open = s.minute >= OPEN_AT && !s.closing && s.minute < 318;
    // ---- spawning
    if (open) {
      const t = s.minute;
      const curve = t < 60 ? 0.6 + (t - 30) / 60 : t < 240 ? 1.2 : t < 300 ? 0.85 : 0.4;
      let rate = theme.spawnRate * curve * (0.55 + s.reputation / 110);
      rate *= s.setup.neon ? (hasUpgrade('neon') ? 1.15 : 1) : 0.45;
      rate *= 0.7 + s.vibe / 160;
      if (s.weather.rain > 0.3) rate *= hasUpgrade('raincover') ? 0.85 : 0.35;
      if (s.outage) rate *= 0.5;
      if (!s.setup.speakers) rate *= 0.6;
      if (s.setup.doorOpen < 0.2) rate *= 0.75;
      sim.spawnAcc += (rate / 60) * dMin;
      while (sim.spawnAcc >= 1) {
        sim.spawnAcc -= 1;
        if (Math.random() < 0.18) this.spawnTakeaway();
        else this.spawn('walkin');
      }
      for (const r of sim.regularsTonight) {
        if (!r.spawned && t >= r.at) {
          r.spawned = true;
          this.spawn(r.id);
        }
      }
    }
    // ---- customer needs
    const anyFans = s.setup.fans && !sim.fanBroken;
    for (const c of sim.customers) {
      if (c.state === 'queue') {
        c.patience -= dMin * 5;
        const seat = this.freeSeat();
        if (seat >= 0) {
          c.seat = seat;
          this.routeToSeat(c);
        } else if (c.patience <= 0) {
          c.mood = 'sad';
          this.leave(c, 'bỏ đi vì hết chỗ ngồi.');
          if (G().dirtyTables.length) toast('Khách bỏ về vì hết chỗ — còn bàn chưa dọn! (bấm 🧽)', 'bad');
        }
        continue;
      }
      if (c.state === 'takeaway' && c.path.length === 0) {
        if (!c.order) this.placeOrder(c);
        if (c.waitingDrink) {
          c.patience -= dMin * (100 / (PATIENCE_MIN * 0.6));
          if (c.patience <= 0) {
            c.mood = 'angry';
            this.leave(c, 'chờ lâu quá, rồ ga bỏ đi.');
          }
        } else if (s.minute >= c.stayUntil) this.leave(c);
        continue;
      }
      if (c.state !== 'seated') continue;
      if (!c.order && !c.waitingDrink && c.drinks === 0) this.placeOrder(c);
      // satisfaction target
      const fit = this.musicMood(c);
      let target = 28 + 46 * fit;
      const v = s.vibe;
      target += v < 20 ? -12 : v <= 40 ? 0 : v <= 75 ? 10 : v <= 90 ? 4 : -14;
      target += anyFans ? (hasUpgrade('fans') ? 7 : 4) : -6;
      if (s.heat > 60) target -= 10 * c.noiseSensitivity;
      if (s.weather.rain > 0.4 && !hasUpgrade('raincover')) target -= 22;
      if (s.outage) target -= s.acoustic ? 0 : 6;
      if (hasUpgrade('plants')) target += 3;
      if (hasUpgrade('mixer') && c.prefGenres.some((g) => g === 'bass' || g === 'experimental')) target += 4;
      target += (s.relationships[c.defId]?.affinity ?? 0) * 0.1;
      if (c.waitingDrink) {
        c.patience -= dMin * (100 / PATIENCE_MIN);
        if (c.patience < 35) target -= 18;
        if (c.patience <= 0) {
          c.mood = 'angry';
          this.leave(c, 'bỏ về vì chờ nước quá lâu.');
          continue;
        }
      }
      c.satisfaction = clamp(c.satisfaction + (target - c.satisfaction) * Math.min(1, 0.06 * dMin));
      c.mood = moodOf(c.satisfaction);
      // drinking
      if (c.drinkLeft > 0) {
        c.drinkLeft = Math.max(0, c.drinkLeft - dMin / rand(25, 45));
        if (c.drinkLeft === 0 && s.minute < 300 && Math.random() < 0.25 + s.vibe / 400 && c.satisfaction > 55 && c.drinks < 3) {
          this.placeOrder(c);
        }
      }
      // dialogue availability (regulars)
      if (!c.dialogueId && !c.talked && c.defId !== 'walkin') {
        c.dialogueId = DialogueSystem.findFor(c.defId);
      }
      // leaving
      const lateLeave = s.minute > 318 || s.closing;
      if (c.satisfaction < 18 && !c.waitingDrink) {
        this.leave(c, 'bực bội bỏ về.');
      } else if (c.drinks > 0 && !c.waitingDrink && c.drinkLeft === 0 && s.minute >= c.stayUntil) {
        this.leave(c, c.satisfaction > 70 ? 'ra về, vẫy tay chào.' : undefined);
      } else if (lateLeave && !c.waitingDrink && Math.random() < 0.25 * dMin) {
        this.leave(c);
      } else if (s.weather.rain > 0.6 && !hasUpgrade('raincover') && Math.random() < 0.05 * dMin && !c.waitingDrink) {
        this.leave(c, 'chạy mưa về.');
      }
    }
  },

  /** per real-time frame movement + animation */
  frameTick(dt: number, speed: number) {
    const s = G();
    let removed = false;
    const lv = sim.analysis;
    for (const c of sim.customers) {
      const step = WALK_SPEED * dt * speed * (c.onBike ? 5 : 1);
      if (c.clipTimer > 0) c.clipTimer -= dt * speed;
      switch (c.state) {
        case 'arriving':
          break;
        case 'toSeat':
        case 'queue':
        case 'leaving':
        case 'npc':
        case 'takeaway': {
          if (c.path.length) {
            const done = moveAlong(c, step);
            if (!c.onBike) c.clip = c.state === 'leaving' ? (c.satisfaction > 70 && c.pos.z < 4 && !c.isNeighbor ? 'Leave' : 'Walk') : 'Walk';
            if (done && c.path.length === 0) {
              if (c.state === 'toSeat') {
                c.state = 'sittingDown';
                c.clip = 'SitDown';
                c.clipTimer = 1.0;
                const seat = sim.seats[c.seat];
                c.pos = { x: seat.x, z: seat.z };
                c.yaw = seat.yaw;
              } else if (c.state === 'leaving') {
                c.state = 'gone';
                removed = true;
              } else if (c.state === 'queue') {
                c.clip = 'Idle';
                c.yaw = Math.PI; // face the shop
              } else if (c.state === 'takeaway') {
                c.yaw = Math.PI / 2;
              } else if (c.state === 'npc') {
                c.yaw = Math.PI / 2;
                c.clip = 'Angry';
                c.mood = 'angry';
              }
            }
          } else if (c.state === 'queue') {
            c.clip = c.patience < 40 ? 'LookAround' : 'Idle';
          }
          if (c.onBike) c.clip = 'Ride';
          // out on the open sidewalk / street in the rain: umbrella up (under the awning it is folded)
          else c.clip = rainClip(c.clip, c.pos.z > OUTDOOR_Z, s.weather.rain);
          break;
        }
        case 'sittingDown':
          if (c.clipTimer <= 0) {
            c.state = 'seated';
            c.clip = 'SitIdle';
          }
          break;
        case 'standingUp':
          if (c.clipTimer <= 0) {
            c.state = 'leaving';
            c.clip = 'Walk';
            if (c.seat >= 0) c.seat = -1;
          }
          break;
        case 'seated': {
          if (c.clipTimer <= 0) {
            c.clip = pickSeatedClip(c, lv.energy, lv.loudness, s.minute);
            c.clipTimer = c.clip === 'DrinkCoffee' ? 3 : rand(4, 9);
          }
          break;
        }
      }
      // smooth ground height (road 0, sidewalk 0.15)
      const groundY = c.onBike ? 0 : c.pos.z < 4.1 ? 0.15 : 0;
      c.y += (groundY - c.y) * Math.min(1, dt * 10);
    }
    if (removed) {
      sim.customers = sim.customers.filter((c) => c.state !== 'gone');
      bumpVersion();
    }
  },

  clearAll() {
    sim.customers = [];
    bumpVersion();
  },
};

function moodOf(sat: number): Expression {
  if (sat >= 70) return 'happy';
  if (sat >= 45) return 'neutral';
  if (sat >= 25) return 'sad';
  return 'angry';
}

function pickSeatedClip(c: Customer, energy: number, loud: number, minute: number): ClipName {
  if (c.mood === 'angry') return 'SitAngry';
  if (c.drinkLeft > 0 && Math.random() < 0.35) return 'DrinkCoffee';
  const late = minute > 280;
  const r = Math.random();
  const fit = musicFit(sim.analysis, c.prefGenres, c.loudnessPref);
  if (energy > 0.35 && loud > 0.15 && fit > 0.5 && r < 0.5) return 'HeadBob';
  if (late && c.mood !== 'happy' && r < 0.25) return 'Sleepy';
  if (c.mood === 'happy' && r < 0.22) return 'Laugh';
  if (r < 0.4) return 'Talk';
  if (r < 0.58) return 'CheckPhone';
  if (r < 0.72 || c.defId === 'linh') return 'LookAround';
  return 'SitIdle';
}

function moveAlong(c: { pos: Vec2; path: Vec2[]; yaw: number }, step: number): boolean {
  const target = c.path[0];
  const dx = target.x - c.pos.x;
  const dz = target.z - c.pos.z;
  const d = Math.hypot(dx, dz);
  const desiredYaw = Math.atan2(dx, dz);
  let diff = desiredYaw - c.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  c.yaw += diff * Math.min(1, step * 6);
  if (d <= step) {
    c.pos = { x: target.x, z: target.z };
    c.path.shift();
    return true;
  }
  c.pos = { x: c.pos.x + (dx / d) * step, z: c.pos.z + (dz / d) * step };
  return false;
}

export { moveAlong };
