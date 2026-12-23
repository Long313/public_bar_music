import type { Appearance, CharacterDef } from '../types';

const SKIN = { light: '#f0c4a0', mid: '#e0a67e', tan: '#c98b62', deep: '#a8704a' };

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'long',
    name: 'Long',
    job: 'Chủ quán · DJ thường trực',
    personality: 'Trầm, tỉ mỉ, thích nghe nhiều hơn nói. Mở quán từ chiếc loa cũ của ba.',
    favoriteDrink: 'den_da',
    favoriteGenres: ['vinyl', 'lofi'],
    loudnessPref: 0.5,
    sugarPref: [10, 30],
    schedule: [0, 1, 2, 3, 4, 5, 6],
    chance: 1,
    arrival: [0, 0],
    appearance: {
      hair: 'Hair_Short',
      torso: 'Tee',
      acc: ['Acc_ApronUp', 'Acc_ApronLow', 'Acc_ApronPocket', 'Acc_HeadphonesNeck'],
      colors: { skin: SKIN.mid, shirt: '#1b1b1d', pants: '#2b2f38', shoes: '#e8e4da', hair: '#141414', acc: '#6b4a2f', acc2: '#a8ff60' },
    },
    bio: 'Người chơi. 32 tuổi, từng làm kỹ thuật âm thanh cho đài phát thanh. Mở PUBLIC MUSIC FM ở mặt tiền nhà ba mẹ để lại.',
    regular: false,
    noiseSensitivity: 0,
  },
  {
    id: 'kai',
    name: 'Kai',
    job: 'DJ khách mời',
    personality: 'Ồn ào, tự tin, sống vì đám đông. Có fanpage vài chục nghìn follow.',
    favoriteDrink: 'freq_zero',
    favoriteGenres: ['bass', 'commercial'],
    loudnessPref: 0.85,
    sugarPref: [20, 40],
    schedule: [4],
    chance: 1,
    arrival: [40, 60],
    appearance: {
      hair: 'Hair_Undercut',
      torso: 'Over',
      longSleeves: true,
      acc: ['Acc_HeadphonesBig'],
      colors: { skin: SKIN.tan, shirt: '#3a2f5c', pants: '#151515', shoes: '#d93434', hair: '#2b1e3a', acc: '#151515', acc2: '#a8ff60' },
    },
    bio: 'DJ underground đang lên. Mỗi tối thứ Sáu chơi ở quán với cát-sê 500.000đ. Muốn quán "bùng nổ" hơn.',
    regular: false,
    arc: 'kai',
    noiseSensitivity: 0,
  },
  {
    id: 'nam',
    name: 'Nam',
    job: 'Kỹ sư âm thanh (nghỉ việc)',
    personality: 'Ít nói, tóc vàng, mê bass nặng. Ngồi một mình, gõ ngón tay theo nhịp.',
    favoriteDrink: 'den_da',
    favoriteGenres: ['bass', 'experimental'],
    loudnessPref: 0.8,
    sugarPref: [0, 20],
    schedule: [1, 2, 3],
    chance: 0.85,
    arrival: [50, 120],
    appearance: {
      hair: 'Hair_Spiky',
      torso: 'Tee',
      colors: { skin: SKIN.light, shirt: '#111111', pants: '#1f2530', shoes: '#151515', hair: '#f1d36b' },
    },
    bio: 'Từng là kỹ sư âm thanh cho một ban nhạc rock. Ban nhạc tan rã, tai trái của anh nghe kém dần. Anh tìm bass để "nghe bằng ngực".',
    regular: true,
    arc: 'nam',
    noiseSensitivity: 0.1,
  },
  {
    id: 'linh',
    name: 'Linh',
    job: 'Biên tập viên tự do',
    personality: 'Hay quan sát đường phố, nói chậm, câu hỏi nào cũng như đang hỏi chính mình.',
    favoriteDrink: 'bac_xiu',
    favoriteGenres: ['ambient', 'vinyl'],
    loudnessPref: 0.35,
    sugarPref: [10, 30],
    schedule: [0, 2, 3, 4, 6],
    chance: 0.9,
    arrival: [90, 160],
    appearance: {
      hair: 'Hair_Long',
      hat: 'Hat_Cap',
      torso: 'Tee',
      colors: { skin: SKIN.light, shirt: '#f2f0ea', pants: '#3b4a63', shoes: '#f2f0ea', hair: '#22160f', acc: '#1f3b2e', acc2: '#a8ff60' },
    },
    bio: 'Ba của Linh từng phát một đài FM "lậu" trên chính con phố này hồi những năm 90. Cô quay lại tìm thứ gì đó cô chưa gọi được tên.',
    regular: true,
    arc: 'linh',
    noiseSensitivity: 0.5,
  },
  {
    id: 'minh',
    name: 'Minh',
    job: 'Sinh viên năm 3, làm beat lo-fi',
    personality: 'Lạc quan, nói nhiều, lúc nào cũng đeo tai nghe một bên.',
    favoriteDrink: 'sua_da',
    favoriteGenres: ['lofi', 'acoustic'],
    loudnessPref: 0.55,
    sugarPref: [20, 50],
    schedule: [1, 3, 5, 6],
    chance: 0.85,
    arrival: [60, 150],
    appearance: {
      hair: 'Hair_Messy',
      torso: 'Tee',
      colors: { skin: SKIN.mid, shirt: '#2f6fb3', pants: '#c9b99a', shoes: '#ffffff', hair: '#1a1410' },
    },
    bio: 'Học công nghệ thông tin nhưng mơ làm nhạc. Thu âm tiếng phố bằng điện thoại để làm sample.',
    regular: true,
    arc: 'minh',
    noiseSensitivity: 0.25,
  },
  {
    id: 'an',
    name: 'An',
    job: 'Sinh viên kiến trúc',
    personality: 'Thẳng tính, uống cà phê đắng không đường, hay cãi Minh.',
    favoriteDrink: 'den_da',
    favoriteGenres: ['acoustic', 'vinyl'],
    loudnessPref: 0.4,
    sugarPref: [0, 10],
    schedule: [1, 3, 5, 6],
    chance: 0.8,
    arrival: [60, 150],
    appearance: {
      hair: 'Hair_Bun',
      torso: 'Tee',
      colors: { skin: SKIN.light, shirt: '#ead9bd', pants: '#2c2c2c', shoes: '#75452e', hair: '#1c1310' },
    },
    bio: 'Bạn thân của Minh từ hồi cấp ba. Đang vẽ đồ án về "những mặt tiền biết thở" của Sài Gòn.',
    regular: true,
    arc: 'minh',
    noiseSensitivity: 0.4,
  },
  {
    id: 'huy',
    name: 'Huy',
    job: 'Nhân viên văn phòng',
    personality: 'Lịch sự, mệt mỏi, nới cà vạt là thấy nhẹ người.',
    favoriteDrink: 'cold_brew',
    favoriteGenres: ['ambient', 'lofi'],
    loudnessPref: 0.4,
    sugarPref: [0, 20],
    schedule: [0, 1, 2, 3, 4],
    chance: 0.8,
    arrival: [30, 90],
    appearance: {
      hair: 'Hair_Short',
      torso: 'Shirt',
      longSleeves: true,
      acc: ['Acc_Collar', 'Acc_Tie', 'Acc_Backpack', 'Acc_BackpackPocket', 'Acc_Strap1', 'Acc_Strap-1', 'Acc_StrapF1', 'Acc_StrapF-1'],
      colors: { skin: SKIN.mid, shirt: '#cfe0ef', pants: '#263042', shoes: '#2a1a12', hair: '#101010', acc: '#3d3d3d', acc2: '#7a1f2b' },
    },
    bio: 'Làm kế toán cho một công ty logistics. Ghé quán sau giờ tăng ca, ngồi đúng 45 phút rồi về.',
    regular: true,
    noiseSensitivity: 0.45,
  },
  {
    id: 'thao',
    name: 'Thảo',
    job: 'Nhiếp ảnh gia đường phố',
    personality: 'Kiên nhẫn, ít khi ngồi yên, chờ ánh đèn neon đẹp nhất mới bấm máy.',
    favoriteDrink: 'soda_chanh',
    favoriteGenres: ['ambient', 'experimental'],
    loudnessPref: 0.35,
    sugarPref: [20, 40],
    schedule: [2, 5, 6],
    chance: 0.8,
    arrival: [80, 200],
    appearance: {
      hair: 'Hair_Long',
      torso: 'Over',
      longSleeves: false,
      acc: ['Acc_Camera', 'Acc_CameraGlass'],
      colors: { skin: SKIN.tan, shirt: '#5a6b4a', pants: '#1d1d1d', shoes: '#c9c2b4', hair: '#3a2416' },
    },
    bio: 'Đang làm bộ ảnh "Vỉa hè còn lại" về những quán xá sắp bị dẹp. Quán của Long là tấm cuối cùng cô muốn chụp.',
    regular: true,
    arc: 'thao',
    noiseSensitivity: 0.35,
  },
  {
    id: 'bac_tu',
    name: 'Bác Tư',
    job: 'Hàng xóm · thợ sửa radio về hưu',
    personality: 'Khó tính, nói to, nhưng nhớ từng bài cải lương và từng chiếc radio trong xóm.',
    favoriteDrink: 'tra_chanh',
    favoriteGenres: ['vinyl', 'acoustic'],
    loudnessPref: 0.25,
    sugarPref: [30, 60],
    schedule: [0, 6],
    chance: 0.7,
    arrival: [20, 70],
    appearance: {
      hair: 'Hair_Old',
      torso: 'Shirt',
      longSleeves: false,
      acc: ['Acc_Glasses', 'Acc_Mustache', 'Acc_Collar'],
      colors: { skin: SKIN.tan, shirt: '#8aa0a8', pants: '#3d3a35', shoes: '#3a2a20', hair: '#cfcfcf', acc: '#ffffff' },
    },
    bio: 'Sống ở căn nhà vàng bên trái 40 năm. Tiệm sửa radio của bác đã đóng cửa cuốn từ lâu.',
    regular: true,
    arc: 'tu',
    noiseSensitivity: 0.95,
  },
  {
    id: 'walkin',
    name: 'Khách vãng lai',
    job: 'Người qua đường',
    personality: 'Ghé ngang, có khi mua mang đi.',
    favoriteDrink: 'sua_da',
    favoriteGenres: ['lofi', 'commercial'],
    loudnessPref: 0.55,
    sugarPref: [20, 60],
    schedule: [0, 1, 2, 3, 4, 5, 6],
    chance: 1,
    arrival: [30, 300],
    appearance: {
      hair: 'Hair_Short',
      hat: 'Hat_Helmet',
      torso: 'Tee',
      colors: { skin: SKIN.mid, shirt: '#d97a3a', pants: '#2b3445', shoes: '#ffffff', hair: '#111111', acc: '#d93434', acc2: '#d93434' },
    },
    bio: 'Mỗi tối một gương mặt khác.',
    regular: false,
    noiseSensitivity: 0.4,
  },
  {
    id: 'may',
    name: 'Mây',
    job: 'Ca sĩ indie (người nổi tiếng)',
    personality: 'Đội mũ, đeo khẩu trang, nhưng ai cũng nhận ra.',
    favoriteDrink: 'freq_zero',
    favoriteGenres: ['lofi', 'ambient'],
    loudnessPref: 0.45,
    sugarPref: [10, 40],
    schedule: [],
    chance: 0,
    arrival: [0, 0],
    appearance: {
      hair: 'Hair_Long',
      hat: 'Hat_Cap',
      torso: 'Over',
      longSleeves: true,
      colors: { skin: SKIN.light, shirt: '#151515', pants: '#151515', shoes: '#f5ebd8', hair: '#6b3f8a', acc: '#151515', acc2: '#915bff' },
    },
    bio: 'Album đầu tay của Mây được thu một phần bằng tiếng mưa trên phố này.',
    regular: false,
    noiseSensitivity: 0.3,
  },
  {
    id: 'phong',
    name: 'Chú Phong',
    job: 'Khách cũ · xe ôm',
    personality: 'Vui tính, kể chuyện như đọc radio.',
    favoriteDrink: 'sua_da',
    favoriteGenres: ['vinyl', 'acoustic'],
    loudnessPref: 0.45,
    sugarPref: [30, 60],
    schedule: [],
    chance: 0,
    arrival: [0, 0],
    appearance: {
      hair: 'Hair_Short',
      hat: 'Hat_Helmet',
      torso: 'Shirt',
      longSleeves: true,
      acc: ['Acc_Collar'],
      colors: { skin: SKIN.deep, shirt: '#3d6b4f', pants: '#2d2a26', shoes: '#151515', hair: '#555555', acc: '#2d5aa0', acc2: '#2d5aa0' },
    },
    bio: 'Khách quen của ba Long từ thời quán còn là tiệm radio. Đi xa nhiều năm rồi bỗng quay lại.',
    regular: false,
    noiseSensitivity: 0.3,
  },
];

export const CHARACTER_MAP: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

// Random looks for walk-in customers ("khách vãng lai").
const SHIRTS = ['#d97a3a', '#3a8f7a', '#c94f6d', '#e0c35a', '#5a6fd9', '#8b5a3a', '#e8e4da', '#2a2a2a', '#7a3ab0'];
const PANTS = ['#2b3445', '#1d1d1d', '#5c4a36', '#3b4a63', '#c9b99a'];
const HAIRS = ['Hair_Short', 'Hair_Messy', 'Hair_Long', 'Hair_Bun', 'Hair_Short', 'Hair_Undercut'];
const HAIR_COL = ['#111111', '#2a1a10', '#3a2416', '#5a3a22', '#111111'];
const SKINS = Object.values(SKIN);

export function walkinAppearance(seed: number): Appearance {
  const r = (n: number, k: number) => Math.abs(Math.floor(Math.sin(seed * 9301 + k * 49297) * 233280)) % n;
  const helmet = r(10, 7) < 3;
  return {
    hair: HAIRS[r(HAIRS.length, 1)],
    hat: helmet ? 'Hat_Helmet' : r(10, 8) < 2 ? 'Hat_Cap' : null,
    torso: r(10, 2) < 3 ? 'Over' : r(10, 3) < 2 ? 'Shirt' : 'Tee',
    longSleeves: r(10, 4) < 3,
    acc: r(10, 5) < 2 ? ['Acc_Glasses'] : [],
    colors: {
      skin: SKINS[r(SKINS.length, 6)],
      shirt: SHIRTS[r(SHIRTS.length, 9)],
      pants: PANTS[r(PANTS.length, 10)],
      shoes: r(2, 11) ? '#f2f2f2' : '#1d1d1d',
      hair: HAIR_COL[r(HAIR_COL.length, 12)],
      acc: ['#d93434', '#2867b2', '#e7b93b', '#3b9a57'][r(4, 13)],
      acc2: '#111111',
    },
  };
}

export const WALKIN_NAMES = [
  'Anh shipper', 'Chị áo cam', 'Cậu học sinh', 'Cô gái tóc ngắn', 'Anh xe ôm', 'Chị văn phòng', 'Cặp đôi', 'Anh thợ ảnh',
  'Bạn sinh viên', 'Chú bảo vệ', 'Anh Tây balo', 'Cô bán vé số', 'Anh grab', 'Chị chủ shop',
];

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const GUEST_HAIRS = ['Hair_Short', 'Hair_Messy', 'Hair_Long', 'Hair_Bun', 'Hair_Undercut', 'Hair_Spiky', 'Hair_Long', 'Hair_Short'];
const GUEST_SHIRTS = [...SHIRTS, '#f2a7b8', '#5fc9a8', '#ffd36b', '#6fa8ff', '#ff8a3d', '#a8ff60', '#f5ebd8', '#d93434'];
const GUEST_PANTS = [...PANTS, '#6a4a8a', '#8fa3b8', '#3a8f7a'];
const GUEST_HAIR_COL = [...HAIR_COL, '#7a4a2c', '#c98c5a', '#e8c35a', '#8a8a8a', '#3a2f5c'];
const GUEST_SHOES = ['#f2f2f2', '#1d1d1d', '#d93434', '#e7b93b', '#6fa8ff', '#f2a7b8'];
export const RAIN_COLORS = ['#4aa3e0', '#e85d75', '#ffd23f', '#5fc9a8', '#915bff', '#ff8a3d', '#2a2a2a', '#7ad3ff'];

/**
 * Online Lounge players: every seed is a different guest (never staff — no apron, no collar/tie uniform).
 * Seeds are short strings (rolled on the join screen); the room keeps them unique.
 */
export function guestAppearance(seed: string): Appearance {
  const h = hashSeed(seed);
  const r = (n: number, k: number) => (Math.imul(h ^ (k * 0x9e3779b1), 2654435761) >>> 0) % n;
  const acc: string[] = [];
  if (r(10, 1) < 2) acc.push('Acc_Glasses');
  const extra = r(20, 2);
  if (extra < 3) acc.push('Acc_HeadphonesNeck');
  else if (extra < 6) acc.push('Acc_Backpack', 'Acc_BackpackPocket', 'Acc_Strap1', 'Acc_Strap-1', 'Acc_StrapF1', 'Acc_StrapF-1');
  else if (extra < 7) acc.push('Acc_Camera', 'Acc_CameraGlass');
  return {
    hair: GUEST_HAIRS[r(GUEST_HAIRS.length, 3)],
    hat: r(10, 4) < 2 ? 'Hat_Cap' : null,
    torso: r(10, 5) < 4 ? 'Over' : 'Tee',
    longSleeves: r(10, 6) < 3,
    acc,
    colors: {
      skin: SKINS[r(SKINS.length, 7)],
      shirt: GUEST_SHIRTS[r(GUEST_SHIRTS.length, 8)],
      pants: GUEST_PANTS[r(GUEST_PANTS.length, 9)],
      shoes: GUEST_SHOES[r(GUEST_SHOES.length, 10)],
      hair: GUEST_HAIR_COL[r(GUEST_HAIR_COL.length, 11)],
      acc: ['#d93434', '#2867b2', '#e7b93b', '#3b9a57', '#151515', '#f2f2f2'][r(6, 12)],
      acc2: '#111111',
      rain: RAIN_COLORS[r(RAIN_COLORS.length, 13)],
    },
  };
}

/** Same person dressed for the rain: 'umb' umbrella only (the clip shows it), 'coat' poncho (riders), 'hood' poncho + hood. */
export function rainGear(a: Appearance, kind: string, key: string): Appearance {
  const rain = a.colors.rain ?? RAIN_COLORS[hashSeed(key) % RAIN_COLORS.length];
  if (kind !== 'coat' && kind !== 'hood') return { ...a, colors: { ...a.colors, rain } };
  const acc = (a.acc ?? []).filter((n) => !/^Acc_(Backpack|Strap|Camera)/.test(n));
  acc.push('Acc_Raincoat');
  if (kind === 'hood') acc.push('Acc_RainHood');
  return { ...a, acc, colors: { ...a.colors, rain } };
}
