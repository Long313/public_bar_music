import { UPGRADE_MAP } from '../data/world';
import { G, setG, toast, logTonight } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';

export const UpgradeSystem = {
  canBuy(id: string): { ok: boolean; reason?: string } {
    const u = UPGRADE_MAP[id];
    const s = G();
    if (!u) return { ok: false, reason: 'Không tồn tại' };
    if (s.upgrades.includes(id)) return { ok: false, reason: 'Đã sở hữu' };
    if (s.money < u.price) return { ok: false, reason: 'Không đủ tiền' };
    return { ok: true };
  },

  buy(id: string): boolean {
    const chk = this.canBuy(id);
    if (!chk.ok) {
      toast(chk.reason ?? 'Không thể mua', 'bad');
      AudioEngine.sfxPlay('error');
      return false;
    }
    const u = UPGRADE_MAP[id];
    setG((s) => ({
      money: s.money - u.price,
      upgrades: [...s.upgrades, id],
      ledger: { ...s.ledger, expenses: [...s.ledger.expenses, { label: `Nâng cấp: ${u.name}`, amount: u.price }] },
    }));
    AudioEngine.sfxPlay('success');
    toast(`Đã lắp ${u.name}!`, 'good');
    logTonight(`Mua nâng cấp ${u.name}.`, 'good');
    return true;
  },

  /** Nodes visible in the 3D scene for the current upgrade set. */
  visibility(upgrades: string[]): Record<string, boolean> {
    const vis: Record<string, boolean> = {};
    for (const u of Object.values(UPGRADE_MAP)) {
      const owned = upgrades.includes(u.id);
      if (u.node) vis[u.node] = owned;
      for (const h of u.hides ?? []) vis[h] = !owned;
    }
    return vis;
  },
};
