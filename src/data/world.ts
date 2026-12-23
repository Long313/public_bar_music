import type { DayTheme, UpgradeDef, Weekday } from '../types';

export const WEEKDAY_VN = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

export const DAY_THEMES: DayTheme[] = [
  {
    day: 0, name: 'Monday Recovery', vn: 'Đầu tuần hồi sức', desc: 'Ambient, ít khách. Ai cũng còn mệt từ cuối tuần.',
    spawnRate: 5, genreBias: { ambient: 1.5, lofi: 1.1, bass: 0.6 }, revenueMult: 0.9, noiseSensitivity: 1.2,
    eventWeights: { rain: 1.2, power: 1, ice: 0.6 }, suggestedPreset: 'rainy_sidewalk',
  },
  {
    day: 1, name: 'Vinyl Night', vn: 'Đêm đĩa than', desc: 'Khách thích âm thanh analog: tiếng rè vinyl, guitar mộc.',
    spawnRate: 6.5, genreBias: { vinyl: 1.8, acoustic: 1.2, commercial: 0.5 }, revenueMult: 1.0, noiseSensitivity: 1.0,
    eventWeights: { old_friend: 1.6, guitar: 1.3 }, suggestedPreset: 'vietnamese_coffee',
  },
  {
    day: 2, name: 'Coffee & Stories', vn: 'Cà phê & chuyện kể', desc: 'Tập trung vào hội thoại. Nhạc nhỏ, chuyện lớn.',
    spawnRate: 6, genreBias: { lofi: 1.4, acoustic: 1.3, bass: 0.6 }, revenueMult: 1.0, noiseSensitivity: 1.1,
    eventWeights: { phone: 1.5, friends: 1.2 }, suggestedPreset: 'midnight_lofi',
  },
  {
    day: 3, name: 'Experimental Session', vn: 'Phiên thử nghiệm', desc: 'Thử âm thanh mới: radio rè, delay, bass méo.',
    spawnRate: 6, genreBias: { experimental: 1.9, bass: 1.2, commercial: 0.4 }, revenueMult: 1.0, noiseSensitivity: 1.0,
    eventWeights: { speaker: 1.5, power: 1.2 }, suggestedPreset: 'broken_radio',
  },
  {
    day: 4, name: 'Guest DJ Night', vn: 'Đêm DJ khách mời', desc: 'Kai lên deck. Đông khách, chi phí DJ 500.000đ.',
    spawnRate: 9.5, genreBias: { bass: 1.6, commercial: 1.3, ambient: 0.6 }, revenueMult: 1.2, noiseSensitivity: 1.15,
    eventWeights: { dj_late: 2.5, crowd: 1.6, patrol: 1.4 }, suggestedPreset: 'underground_bass',
  },
  {
    day: 5, name: 'Sidewalk Party', vn: 'Tiệc vỉa hè', desc: 'Lượng khách và doanh thu cao nhất tuần. Hàng xóm cũng... thức.',
    spawnRate: 12, genreBias: { commercial: 1.5, bass: 1.3, lofi: 0.9 }, revenueMult: 1.35, noiseSensitivity: 1.3,
    eventWeights: { crowd: 2, patrol: 1.6, complaint: 1.6, celebrity: 1.4, friends: 1.5 }, suggestedPreset: 'friday_night',
  },
  {
    day: 6, name: 'Slow Sunday', vn: 'Chủ nhật chậm', desc: 'Nhạc nhẹ, nhiều câu chuyện riêng tư. Khách ngồi lâu.',
    spawnRate: 6, genreBias: { acoustic: 1.5, ambient: 1.3, vinyl: 1.2, bass: 0.5 }, revenueMult: 1.05, noiseSensitivity: 1.25,
    eventWeights: { rain: 1.4, guitar: 1.5, stuck_rain: 1.4 }, suggestedPreset: 'vietnamese_coffee',
  },
];

export function weekdayOf(day: number): Weekday {
  return (((day - 1) % 7) + 7) % 7 as Weekday;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'speakers', name: 'Loa mới', desc: 'Cặp loa thùng 2 bass, cao 1m25.', effect: 'Bass sâu hơn: +8 Vibe khi mở nhạc có bass, ít hỏng hơn.', price: 2500000, node: 'UPGRADE_speakers', hides: ['Speaker_L', 'Speaker_R'], icon: '🔊' },
  { id: 'mixer', name: 'Mixer mới', desc: 'Dải LED VU trước bàn DJ.', effect: '+5 Vibe nền, khách mê nhạc hài lòng hơn.', price: 1800000, node: 'UPGRADE_mixer', icon: '🎛️' },
  { id: 'vinyl', name: 'Đầu đĩa vinyl cổ', desc: 'Chiếc máy hát gỗ đặt trên quầy.', effect: 'Đêm Vinyl (Thứ Ba) doanh thu x1.25; khách thích vinyl +4 hài lòng mỗi ly.', price: 1500000, node: 'UPGRADE_vinyl', icon: '💿' },
  { id: 'fans', name: 'Quạt mới', desc: 'Quạt cây màu bạc hà, chạy êm.', effect: 'Khách ngồi mát hơn (+3 hài lòng khi bật quạt), quạt không còn hỏng.', price: 800000, node: '', icon: '🌀' },
  { id: 'table', name: 'Bàn ghế thêm', desc: 'Thêm 1 bàn và 2 ghế inox.', effect: '+2 chỗ ngồi.', price: 1200000, node: 'UPGRADE_table', icon: '🪑' },
  { id: 'espresso', name: 'Máy pha cà phê', desc: 'Máy espresso 3 họng.', effect: 'Pha nhanh hơn 40%, “Pha nhanh” đạt 85% chất lượng.', price: 3000000, node: 'UPGRADE_espresso', icon: '☕' },
  { id: 'neon', name: 'Đèn neon mới', desc: 'Neon sóng tím + biển OPEN.', effect: '+15% khách ghé.', price: 1000000, node: 'UPGRADE_neon', icon: '💡' },
  { id: 'plants', name: 'Cây cảnh', desc: 'Chậu cây, dây leo treo hiên.', effect: 'Hàng xóm thiện cảm: Heat giảm nhanh hơn 15%, +3 hài lòng.', price: 600000, node: 'UPGRADE_plants', icon: '🪴' },
  { id: 'decor', name: 'Phụ kiện trang trí', desc: 'Cờ dây và lồng đèn.', effect: '+5 Vibe, Thứ Bảy doanh thu +10%.', price: 900000, node: 'UPGRADE_decor', icon: '🏮' },
  { id: 'soundproof', name: 'Vật liệu cách âm', desc: 'Mút tiêu âm và gioăng cửa.', effect: 'Heat sinh ra -30% (cửa khép: -50%).', price: 2200000, node: 'UPGRADE_soundproof', icon: '🧱' },
  { id: 'raincover', name: 'Mái che mưa', desc: 'Bạt che cả khu bàn vỉa hè.', effect: 'Mưa không đuổi khách ngồi ngoài.', price: 1600000, node: 'UPGRADE_raincover', icon: '⛱️' },
];

export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<string, UpgradeDef>;

// ---------------------------------------------------------------------------- time
export const NIGHT_START = 19 * 60 + 30; // 19:30
export const OPEN_AT = 30; // 20:00 (minutes after 19:30)
export const ACT2_AT = 120; // 21:30
export const ACT3_AT = 240; // 23:30
export const FREQ_ZERO_AT = 300; // 00:30
export const CLOSE_AT = 330; // 01:00
export const REAL_SECONDS_PER_NIGHT = 600; // 10 minutes at x1

export function clockString(min: number): string {
  const total = (NIGHT_START + Math.floor(min)) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function actOf(min: number): 0 | 1 | 2 | 3 {
  if (min < OPEN_AT) return 0;
  if (min < ACT2_AT) return 1;
  if (min < ACT3_AT) return 2;
  return 3;
}

// ---------------------------------------------------------------------------- lighting presets
export interface LightPreset {
  t: number;
  label: string;
  sky: [string, string]; // top, horizon
  fog: string;
  ambient: number;
  moon: number;
  moonColor: string;
  interior: number;
  street: number;
  neonBoost: number;
  purpleFill: number;
  exposure: number;
}

export const LIGHT_PRESETS: LightPreset[] = [
  { t: 0, label: '19:30 · Chuẩn bị mở cửa', sky: ['#1c2a4a', '#d9825a'], fog: '#2a2a3a', ambient: 0.55, moon: 0.9, moonColor: '#ffc9a0', interior: 0.6, street: 0.4, neonBoost: 0.6, purpleFill: 0.5, exposure: 1.05 },
  { t: 30, label: '20:00 · Lên đèn', sky: ['#141d36', '#6b4a6a'], fog: '#1f2234', ambient: 0.4, moon: 0.6, moonColor: '#b9c4ff', interior: 1.0, street: 1.0, neonBoost: 1.0, purpleFill: 0.8, exposure: 1.0 },
  { t: 120, label: '21:30 · Đông khách', sky: ['#0f1530', '#3a2c55'], fog: '#191c2c', ambient: 0.32, moon: 0.45, moonColor: '#9fb0ff', interior: 1.1, street: 1.1, neonBoost: 1.1, purpleFill: 1.0, exposure: 1.0 },
  { t: 240, label: '23:30 · Late Night', sky: ['#0a0f22', '#241d3d'], fog: '#141726', ambient: 0.26, moon: 0.35, moonColor: '#8a9cff', interior: 0.95, street: 1.0, neonBoost: 1.15, purpleFill: 1.1, exposure: 0.98 },
  { t: 300, label: '00:30 · Frequency Zero', sky: ['#070a18', '#2a1640'], fog: '#110f20', ambient: 0.22, moon: 0.3, moonColor: '#9a7cff', interior: 0.75, street: 0.9, neonBoost: 1.3, purpleFill: 1.3, exposure: 0.96 },
  { t: 330, label: '01:00 · Đóng cửa', sky: ['#05070f', '#141428'], fog: '#0c0d16', ambient: 0.18, moon: 0.28, moonColor: '#8090d0', interior: 0.45, street: 0.85, neonBoost: 0.7, purpleFill: 0.8, exposure: 0.95 },
];

// ---------------------------------------------------------------------------- endings
export interface EndingDef {
  id: 'hoa_tan' | 'dong_cua' | 'tan_so_0';
  title: string;
  subtitle: string;
  lines: string[];
  preset: string;
  color: string;
}

export const ENDINGS: Record<EndingDef['id'], EndingDef> = {
  hoa_tan: {
    id: 'hoa_tan', title: 'HÒA TAN', subtitle: 'Ending 1', preset: 'friday_night', color: '#FFC857',
    lines: [
      'Quán đông nhất phố. Loa to nhất phố. Doanh thu đẹp nhất từ trước tới giờ.',
      'Playlist giờ là top trending. Ai cũng biết bài, không ai nhớ quán.',
      'Linh không còn ngồi ghế đỏ góc trái. Nam đổi sang quán khác có bass "thật" hơn.',
      'Long đứng sau deck, nhìn những gương mặt lạ, thấy mình cũng là một gương mặt lạ.',
      'PUBLIC MUSIC FM vẫn sáng đèn. Chỉ là tần số của nó đã hòa vào tiếng ồn chung.',
    ],
  },
  dong_cua: {
    id: 'dong_cua', title: 'ĐÓNG CỬA', subtitle: 'Ending 2', preset: 'silent_frequency', color: '#D93434',
    lines: [
      'Tiền thuê tháng này không đủ. Tháng sau cũng không.',
      'Đêm cuối, không có khách. Long đặt mặt B của chiếc đĩa ba để lại lên mâm.',
      'Anh nghe hết mặt đĩa, đến tiếng kim rè cuối cùng.',
      'Tắt neon. Tiếng quạt chậm dần. Kéo cánh cửa kính lại.',
      'Con phố vẫn còn đó. Chỉ thiếu một tần số.',
    ],
  },
  tan_so_0: {
    id: 'tan_so_0', title: 'TẦN SỐ 0', subtitle: 'Ending 3', preset: 'frequency_zero', color: '#A8FF60',
    lines: [
      'Không phải quán đông nhất. Không phải quán to nhất.',
      'Nhưng 0 giờ 30 mỗi đêm, cả con phố như cùng chỉnh về một tần số.',
      'Bác Tư mang radio cũ ra ngồi cùng. Nam chỉnh lại loa. Minh thu tiếng mưa làm beat mới.',
      'Thảo treo tấm ảnh cuối cùng của bộ "Vỉa hè còn lại" ngay trên quầy.',
      'Linh mở cuốn băng của ba cô. Tiếng phát thanh năm 1997 vang lên giữa phố:',
      '"Đây là tần số 0. Không ai bắt được, trừ những người đang thức cùng nhau."',
    ],
  },
};
