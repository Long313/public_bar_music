import type { DrinkId, GlassType, Garnish, Ingredient, Inventory, Recipe, StockKey } from '../types';

export const RECIPES: Recipe[] = [
  {
    id: 'den_da', name: 'Cà phê đen đá', price: 25000, glass: 'thuy_tinh', ingredients: ['ca_phe'], ice: 2, sugar: [10, 40],
    mix: 'stir', garnish: 'none', desc: 'Phin robusta, đá viên, chút đường.', color: '#2a160c', baseTime: 6,
  },
  {
    id: 'sua_da', name: 'Cà phê sữa đá', price: 30000, glass: 'thuy_tinh', ingredients: ['ca_phe', 'sua_dac'], ice: 2, sugar: [0, 20],
    mix: 'stir', garnish: 'none', desc: 'Sữa đặc dưới đáy, phin rót lên, khuấy đều.', color: '#7a4a28', baseTime: 7,
  },
  {
    id: 'bac_xiu', name: 'Bạc xỉu', price: 35000, glass: 'ly_cao', ingredients: ['sua_dac', 'sua_tuoi', 'ca_phe'], ice: 2, sugar: [0, 20],
    mix: 'stir', garnish: 'none', desc: 'Nhiều sữa, ít cà phê, ngọt dịu.', color: '#c89a6a', baseTime: 8,
  },
  {
    id: 'cold_brew', name: 'Cold Brew', price: 45000, glass: 'ly_cao', ingredients: ['cold_brew'], ice: 3, sugar: [0, 10],
    mix: 'none', garnish: 'lat_chanh', desc: 'Ủ lạnh 16 giờ, thêm lát cam chanh.', color: '#3b2212', baseTime: 5,
  },
  {
    id: 'tra_dao', name: 'Trà đào', price: 40000, glass: 'ly_cao', ingredients: ['tra', 'dao', 'siro'], ice: 2, sugar: [30, 60],
    mix: 'shake', garnish: 'lat_dao', desc: 'Trà đen, siro đào, miếng đào giòn.', color: '#e39a4a', baseTime: 9,
  },
  {
    id: 'tra_chanh', name: 'Trà chanh', price: 25000, glass: 'nhua', ingredients: ['tra', 'chanh'], ice: 3, sugar: [40, 70],
    mix: 'shake', garnish: 'ong_hut', desc: 'Món quốc dân của vỉa hè.', color: '#e7c15a', baseTime: 6,
  },
  {
    id: 'soda_chanh', name: 'Soda chanh', price: 40000, glass: 'ly_cao', ingredients: ['soda', 'chanh', 'siro'], ice: 2, sugar: [20, 50],
    mix: 'stir', garnish: 'lat_chanh', desc: 'Sủi tăm, chua nhẹ, mát lạnh.', color: '#cfe8a0', baseTime: 7,
  },
  {
    id: 'freq_zero', name: 'Mocktail Frequency Zero', price: 65000, glass: 'ly_cao', ingredients: ['soda', 'dao', 'bac_ha', 'siro'],
    ice: 1, sugar: [20, 40], mix: 'shake', garnish: 'la_bac_ha', desc: 'Signature của quán: tím, xanh, như tín hiệu radio lúc nửa đêm.',
    color: '#915bff', baseTime: 12,
  },
];

export const RECIPE_MAP = Object.fromEntries(RECIPES.map((r) => [r.id, r])) as Record<DrinkId, Recipe>;

export const GLASSES: { id: GlassType; name: string }[] = [
  { id: 'thuy_tinh', name: 'Ly thủy tinh' },
  { id: 'nhua', name: 'Ly nhựa' },
  { id: 'ly_cao', name: 'Ly cao' },
];

export const INGREDIENTS: { id: Ingredient; name: string; stock: StockKey; color: string }[] = [
  { id: 'ca_phe', name: 'Cà phê phin', stock: 'ca_phe', color: '#2a160c' },
  { id: 'cold_brew', name: 'Cold brew', stock: 'ca_phe', color: '#3b2212' },
  { id: 'sua_dac', name: 'Sữa đặc', stock: 'sua', color: '#f3e3c3' },
  { id: 'sua_tuoi', name: 'Sữa tươi', stock: 'sua', color: '#fbf8f0' },
  { id: 'tra', name: 'Trà đen', stock: 'tra', color: '#8a4a1c' },
  { id: 'dao', name: 'Đào', stock: 'trai_cay', color: '#f2a65a' },
  { id: 'chanh', name: 'Chanh', stock: 'trai_cay', color: '#b6d957' },
  { id: 'bac_ha', name: 'Bạc hà', stock: 'trai_cay', color: '#4ec27a' },
  { id: 'soda', name: 'Soda', stock: 'soda', color: '#dff3f5' },
  { id: 'siro', name: 'Siro', stock: 'siro', color: '#915bff' },
];

export const GARNISHES: { id: Garnish; name: string }[] = [
  { id: 'none', name: 'Không' },
  { id: 'lat_chanh', name: 'Lát chanh' },
  { id: 'lat_dao', name: 'Lát đào' },
  { id: 'la_bac_ha', name: 'Lá bạc hà' },
  { id: 'ong_hut', name: 'Ống hút' },
];

export const STOCK_INFO: Record<StockKey, { name: string; pack: number; price: number; unit: string }> = {
  ca_phe: { name: 'Cà phê', pack: 20, price: 120000, unit: 'phần' },
  sua: { name: 'Sữa', pack: 20, price: 90000, unit: 'phần' },
  da: { name: 'Đá viên', pack: 30, price: 30000, unit: 'phần' },
  tra: { name: 'Trà', pack: 20, price: 60000, unit: 'phần' },
  trai_cay: { name: 'Trái cây & lá', pack: 15, price: 90000, unit: 'phần' },
  soda: { name: 'Soda', pack: 12, price: 96000, unit: 'lon' },
  siro: { name: 'Siro', pack: 25, price: 80000, unit: 'phần' },
  ly: { name: 'Ly & ống hút', pack: 50, price: 50000, unit: 'cái' },
};

export const START_INVENTORY: Inventory = { ca_phe: 30, sua: 20, da: 40, tra: 15, trai_cay: 12, soda: 8, siro: 15, ly: 60 };

/** Stock units consumed by one drink. */
export function stockNeeds(id: DrinkId): Partial<Record<StockKey, number>> {
  const r = RECIPE_MAP[id];
  const need: Partial<Record<StockKey, number>> = { ly: 1 };
  if (r.ice > 0) need.da = r.ice;
  for (const ing of r.ingredients) {
    const k = INGREDIENTS.find((i) => i.id === ing)!.stock;
    need[k] = (need[k] ?? 0) + (ing === 'cold_brew' ? 2 : 1);
  }
  return need;
}

export function canMake(id: DrinkId, inv: Inventory): boolean {
  const need = stockNeeds(id);
  return (Object.keys(need) as StockKey[]).every((k) => inv[k] >= (need[k] ?? 0));
}

export function formatVND(n: number): string {
  const s = Math.round(n).toLocaleString('vi-VN');
  return `${s}đ`;
}

export function formatK(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}tr`;
  return `${Math.round(n / 1000)}k`;
}
