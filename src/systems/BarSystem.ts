import type { DrinkId, Garnish, GlassType, Ingredient } from '../types';
import { RECIPE_MAP } from '../data/menu';
import { G, setG, toast, clamp, hasUpgrade } from '../stores/gameStore';
import { sim } from '../gameplay/sim';
import { EconomySystem } from './EconomySystem';
import { CustomerSystem } from './CustomerSystem';
import { AudioEngine } from '../audio/AudioEngine';

export interface CraftState {
  glass: GlassType | null;
  ingredients: Ingredient[];
  ice: number;
  sugar: number;
  fill: number; // 0..1
  mix: 'stir' | 'shake' | 'none';
  mixCount: number;
  garnish: Garnish;
}

export const emptyCraft = (): CraftState => ({ glass: null, ingredients: [], ice: 0, sugar: 30, fill: 0, mix: 'none', mixCount: 0, garnish: 'none' });

/** Pure scoring of a hand-made drink (unit tested). */
export function evaluateCraft(drink: DrinkId, c: CraftState, sugarPref?: [number, number]): { quality: number; notes: string[] } {
  const r = RECIPE_MAP[drink];
  const notes: string[] = [];
  let q = 0;
  // glass 10
  if (c.glass === r.glass) q += 10;
  else notes.push('Sai loại ly');
  // ingredients 30 (Jaccard)
  const want = new Set(r.ingredients);
  const got = new Set(c.ingredients);
  const inter = [...want].filter((x) => got.has(x)).length;
  const union = new Set([...want, ...got]).size || 1;
  const jac = inter / union;
  q += 30 * jac;
  if (jac < 1) notes.push(inter < want.size ? 'Thiếu nguyên liệu' : 'Thừa nguyên liệu');
  // ice 10
  const iceDiff = Math.abs(c.ice - r.ice);
  q += Math.max(0, 10 - iceDiff * 5);
  if (iceDiff) notes.push(c.ice > r.ice ? 'Nhiều đá quá' : 'Ít đá quá');
  // sugar 15: inside recipe range, bonus if inside the customer's taste
  const [lo, hi] = r.sugar;
  const sugarOk = c.sugar >= lo && c.sugar <= hi;
  let sugarScore = sugarOk ? 10 : Math.max(0, 10 - Math.min(Math.abs(c.sugar - lo), Math.abs(c.sugar - hi)) / 4);
  if (sugarPref) {
    if (c.sugar >= sugarPref[0] && c.sugar <= sugarPref[1]) sugarScore += 5;
    else notes.push('Chưa đúng khẩu vị đường của khách');
  } else sugarScore += 2.5;
  q += sugarScore;
  if (!sugarOk) notes.push(c.sugar < lo ? 'Nhạt đường' : 'Ngọt quá');
  // fill 15 (target 75-92%)
  const fillScore = c.fill >= 0.75 && c.fill <= 0.92 ? 15 : c.fill > 0.92 ? Math.max(0, 15 - (c.fill - 0.92) * 150) : Math.max(0, 15 - (0.75 - c.fill) * 40);
  q += fillScore;
  if (c.fill > 0.97) notes.push('Tràn ly!');
  else if (c.fill < 0.6) notes.push('Rót thiếu');
  // mix 10
  if (r.mix === 'none') q += c.mix === 'none' ? 10 : 6;
  else if (c.mix === r.mix) q += Math.min(10, 4 + c.mixCount * 1.5);
  else notes.push(r.mix === 'shake' ? 'Món này phải lắc' : 'Món này phải khuấy');
  // garnish 10
  if (c.garnish === r.garnish) q += 10;
  else if (r.garnish === 'none') q += 4;
  else notes.push('Sai trang trí');
  return { quality: clamp(q / 100, 0, 1), notes };
}

export function quickQuality(): number {
  return hasUpgrade('espresso') ? 0.85 : 0.72;
}

export const BarSystem = {
  /** Queue a quick-craft for a ticket (Long makes it automatically at the bar). */
  quickCraft(uid: number) {
    const t = G().orders.find((o) => o.uid === uid);
    if (!t) return;
    if (sim.craftQueue.some((j) => j.uid === uid)) return;
    const missing = EconomySystem.missingFor(t.drink);
    if (missing.length) {
      toast(`Hết nguyên liệu cho ${RECIPE_MAP[t.drink].name}: ${missing.join(', ')}`, 'bad');
      AudioEngine.sfxPlay('error');
      return;
    }
    const s = G();
    let secs = RECIPE_MAP[t.drink].baseTime * (hasUpgrade('espresso') ? 0.6 : 1);
    if (s.setup.coffeePrepped > 0 && ['den_da', 'sua_da', 'bac_xiu'].includes(t.drink)) secs *= 0.5;
    if (s.energy < 25) secs *= 1.4;
    const startAt = Math.max(sim.realTime, sim.craftQueue.length ? sim.craftQueue[sim.craftQueue.length - 1].doneAt : 0);
    sim.craftQueue.push({ uid, quality: quickQuality() - (s.energy < 25 ? 0.1 : 0), doneAt: startAt + secs });
  },

  quickCraftAll() {
    for (const o of G().orders) this.quickCraft(o.uid);
  },

  /** Hand-made drink from the mini-game. */
  serveHandmade(uid: number, drink: DrinkId, quality: number): boolean {
    if (!EconomySystem.consume(drink)) {
      toast('Không đủ nguyên liệu!', 'bad');
      AudioEngine.sfxPlay('error');
      return false;
    }
    const s = G();
    if (s.setup.coffeePrepped > 0 && ['den_da', 'sua_da', 'bac_xiu'].includes(drink)) setG((st) => ({ setup: { ...st.setup, coffeePrepped: st.setup.coffeePrepped - 1 } }));
    setG((st) => ({ energy: clamp(st.energy - 1.5) }));
    const ok = CustomerSystem.serve(uid, drink, quality);
    if (ok) AudioEngine.sfxPlay('success');
    return ok;
  },

  /** brew a batch of phin coffee during prep (speeds up coffee drinks) */
  prepCoffee() {
    const s = G();
    if (s.inventory.ca_phe < 6) {
      toast('Không đủ cà phê để ủ trước.', 'bad');
      return;
    }
    setG((st) => ({ inventory: { ...st.inventory, ca_phe: st.inventory.ca_phe - 6 }, setup: { ...st.setup, coffeePrepped: st.setup.coffeePrepped + 10 }, energy: clamp(st.energy - 4) }));
    AudioEngine.sfxPlay('pour');
    toast('Đã pha sẵn một mẻ cà phê phin (10 ly).', 'good');
  },

  frameTick() {
    if (!sim.craftQueue.length) return;
    const job = sim.craftQueue[0];
    const long = sim.staff.long;
    if (long.station !== 'bar' && !sim.staff.kai.active) long.station = 'bar';
    if (sim.realTime >= job.doneAt) {
      sim.craftQueue.shift();
      const t = G().orders.find((o) => o.uid === job.uid);
      if (t && EconomySystem.consume(t.drink)) {
        const s = G();
        if (s.setup.coffeePrepped > 0 && ['den_da', 'sua_da', 'bac_xiu'].includes(t.drink)) setG((st) => ({ setup: { ...st.setup, coffeePrepped: st.setup.coffeePrepped - 1 } }));
        setG((st) => ({ energy: clamp(st.energy - 1) }));
        CustomerSystem.serve(job.uid, t.drink, job.quality);
      } else if (t) {
        toast(`Hết nguyên liệu giữa chừng — ${RECIPE_MAP[t.drink].name} cho ${t.name} chưa pha được. Nhập hàng rồi pha lại.`, 'bad');
        AudioEngine.sfxPlay('error');
      }
    }
  },

  busy(): boolean {
    return sim.craftQueue.length > 0;
  },
};
