import { ACT2_AT, ACT3_AT, CLOSE_AT, FREQ_ZERO_AT, OPEN_AT, REAL_SECONDS_PER_NIGHT } from '../data/world';
import { G, setG, toast, logTonight } from '../stores/gameStore';

/** game minutes advanced per real second at x1 (330 game minutes in ~10 real minutes) */
export const MINUTES_PER_SECOND = CLOSE_AT / REAL_SECONDS_PER_NIGHT;

const MILESTONES: { at: number; text: string; tone: 'good' | 'info' | 'bad' }[] = [
  { at: OPEN_AT, text: '20:00 — Quán chính thức mở cửa!', tone: 'good' },
  { at: ACT2_AT, text: '21:30 — Hồi 2: giờ cao điểm. Giữ cân bằng giữa Vibe và độ ồn.', tone: 'info' },
  { at: 210, text: '23:00 — Sau 23 giờ, tiếng ồn làm hàng xóm khó chịu gấp đôi.', tone: 'bad' },
  { at: ACT3_AT, text: '23:30 — Hồi 3: Late night. Hạ âm lượng, lắng nghe khách quen.', tone: 'info' },
  { at: FREQ_ZERO_AT, text: '00:30 — FREQUENCY ZERO. Giờ của những câu chuyện.', tone: 'good' },
  { at: CLOSE_AT, text: '01:00 — Đến giờ đóng cửa. Dọn bàn, tắt thiết bị, kéo cửa.', tone: 'info' },
];

export const TimeSystem = {
  /** Advance the clock; returns game minutes advanced. */
  advance(realDt: number): number {
    const s = G();
    if (s.paused || s.speed === 0 || s.activeDialogue) return 0;
    const dMin = realDt * s.speed * MINUTES_PER_SECOND;
    const prev = s.minute;
    const next = Math.min(prev + dMin, CLOSE_AT + 30);
    for (const m of MILESTONES) {
      if (prev < m.at && next >= m.at) {
        toast(m.text, m.tone);
        logTonight(m.text, m.tone);
      }
    }
    setG({ minute: next });
    return next - prev;
  },
};
