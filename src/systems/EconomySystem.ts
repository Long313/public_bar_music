import { DAY_THEMES, UPGRADE_MAP, weekdayOf } from '../data/world';
import { STOCK_INFO, stockNeeds } from '../data/menu';
import type { DrinkId, Inventory, StockKey } from '../types';
import { G, setG, hasUpgrade, toast, logTonight } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';

export const RENT_PER_DAY = 350_000;
export const DJ_FEE = 500_000;

export const EconomySystem = {
  /** Records the sale; returns the tip. */
  sellDrink(price: number, satisfaction: number, quality: number): number {
    const s = G();
    const theme = DAY_THEMES[weekdayOf(s.day)];
    let mult = theme.revenueMult;
    if (weekdayOf(s.day) === 1 && hasUpgrade('vinyl')) mult *= 1.25;
    if (weekdayOf(s.day) === 5 && hasUpgrade('decor')) mult *= 1.1;
    const tip = Math.round((price * Math.max(0, (satisfaction - 55) / 120) * mult + price * (mult - 1) + (quality > 0.9 ? 5000 : 0)) / 1000) * 1000;
    setG((st) => ({
      money: st.money + price + tip,
      ledger: { ...st.ledger, revenue: st.ledger.revenue + price, tips: st.ledger.tips + tip, served: st.ledger.served + 1 },
    }));
    AudioEngine.sfxPlay('coin');
    return tip;
  },

  consume(drink: DrinkId): boolean {
    const need = stockNeeds(drink);
    const inv = { ...G().inventory };
    for (const k of Object.keys(need) as StockKey[]) {
      if (inv[k] < (need[k] ?? 0)) return false;
    }
    for (const k of Object.keys(need) as StockKey[]) inv[k] -= need[k] ?? 0;
    setG({ inventory: inv });
    return true;
  },

  missingFor(drink: DrinkId): StockKey[] {
    const need = stockNeeds(drink);
    const inv = G().inventory;
    return (Object.keys(need) as StockKey[]).filter((k) => inv[k] < (need[k] ?? 0));
  },

  buyStock(k: StockKey, packs = 1, priceMult = 1): boolean {
    const info = STOCK_INFO[k];
    const cost = info.price * packs * priceMult;
    if (G().money < cost) {
      toast('Không đủ tiền nhập hàng.', 'bad');
      AudioEngine.sfxPlay('error');
      return false;
    }
    setG((s) => ({
      money: s.money - cost,
      inventory: { ...s.inventory, [k]: s.inventory[k] + info.pack * packs },
      ledger: { ...s.ledger, expenses: [...s.ledger.expenses, { label: `Nhập ${info.name}`, amount: cost }] },
    }));
    AudioEngine.sfxPlay('coin');
    return true;
  },

  suggestedRestock(inv: Inventory): Partial<Record<StockKey, number>> {
    const target: Inventory = { ca_phe: 30, sua: 20, da: 0, tra: 15, trai_cay: 12, soda: 8, siro: 12, ly: 50 };
    const out: Partial<Record<StockKey, number>> = {};
    for (const k of Object.keys(target) as StockKey[]) {
      const short = target[k] - inv[k];
      if (short > 0) out[k] = Math.ceil(short / STOCK_INFO[k].pack);
    }
    return out;
  },

  /** Expenses charged at closing time. Ingredient purchases are charged when bought. */
  nightlyExpenses(): { label: string; amount: number }[] {
    const s = G();
    const wd = weekdayOf(s.day);
    const out: { label: string; amount: number }[] = [{ label: 'Tiền thuê mặt bằng (ngày)', amount: RENT_PER_DAY }];
    let power = 45_000;
    if (s.setup.speakers) power += hasUpgrade('speakers') ? 30_000 : 22_000;
    if (s.setup.neon) power += hasUpgrade('neon') ? 15_000 : 10_000;
    if (s.setup.fans) power += 6_000;
    if (hasUpgrade('espresso')) power += 12_000;
    out.push({ label: 'Tiền điện', amount: power });
    out.push({ label: 'Đá viên giao tận nơi', amount: 30_000 });
    const owned = s.upgrades.reduce((a, id) => a + (UPGRADE_MAP[id]?.price ?? 0), 0);
    out.push({ label: 'Bảo trì thiết bị', amount: 15_000 + Math.round(owned * 0.002 / 1000) * 1000 });
    if (wd === 4 && s.guestDJ === 'kai') out.push({ label: 'Cát-sê DJ Kai', amount: DJ_FEE });
    if (s.upgrades.includes('decor')) out.push({ label: 'Trang trí (thay hoa, nến)', amount: 10_000 });
    return out;
  },

  closeBooks() {
    const exps = this.nightlyExpenses();
    const total = exps.reduce((a, e) => a + e.amount, 0);
    setG((s) => ({ money: s.money - total, ledger: { ...s.ledger, expenses: [...s.ledger.expenses, ...exps], closedAt: s.ledger.expenses.length + exps.length } }));
    // daily ice delivery for tomorrow, leftover ice melts
    setG((s) => ({ inventory: { ...s.inventory, da: 40 } }));
    logTonight(`Chi phí cuối ngày: ${total.toLocaleString('vi-VN')}đ`, 'info');
  },
};
