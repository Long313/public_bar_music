import { DAY_THEMES, weekdayOf } from '../data/world';
import { sim } from '../gameplay/sim';
import { G, setG, clamp, hasUpgrade } from '../stores/gameStore';
import { analyzeMix, musicFit } from '../audio/mixMath';
import type { Genre } from '../types';

export const VIBE_LABEL = (v: number) =>
  v <= 20 ? 'Chán — khách bỏ về' : v <= 40 ? 'Yên tĩnh' : v <= 75 ? 'Lý tưởng' : v <= 90 ? 'Sôi động' : 'Quá hỗn loạn';
export const HEAT_LABEL = (h: number) =>
  h <= 30 ? 'An toàn' : h <= 60 ? 'Hàng xóm chú ý' : h <= 80 ? 'Nguy cơ bị phàn nàn' : h < 100 ? 'Xe tuần tra có thể tới' : 'Bị yêu cầu đóng cửa';

export interface HeatInputs {
  loudness: number;
  bass: number;
  crowd: number;
  minute: number;
  doorOpen: number;
  soundproof: boolean;
  plants: boolean;
  sensitivity: number;
  silent: boolean;
}

/** Pure heat delta per game minute (tested in tests/systems.test.ts). */
export function heatDelta(i: HeatInputs): number {
  const late = i.minute >= 210 ? 1.6 : 1; // after 23:00
  const veryLate = i.minute >= 300 ? 1.25 : 1; // after 00:30
  const door = 0.55 + 0.45 * i.doorOpen;
  const proof = i.soundproof ? (i.doorOpen < 0.3 ? 0.5 : 0.7) : 1;
  const gain = (Math.pow(i.loudness, 1.5) * 1.05 + Math.pow(i.bass, 1.3) * 0.95 + Math.min(12, i.crowd) * 0.018) * late * veryLate * door * proof * i.sensitivity;
  let decay = 0.85 + (i.silent ? 0.9 : 0) + (i.loudness < 0.2 ? 0.5 : 0);
  if (i.plants) decay *= 1.15;
  return gain - decay;
}

export const AtmosphereSystem = {
  refreshAnalysis() {
    const s = G();
    sim.analysis = analyzeMix(s.mix, { speakersOn: s.setup.speakers && sim.speakerGlitch <= 0, outage: s.outage });
  },

  minuteTick(dMin: number) {
    const s = G();
    this.refreshAnalysis();
    const a = sim.analysis;
    const theme = DAY_THEMES[weekdayOf(s.day)];
    const seated = sim.customers.filter((c) => c.state === 'seated' || c.state === 'sittingDown');
    const crowd = sim.customers.filter((c) => c.state !== 'gone' && c.state !== 'leaving').length;

    // ---------- vibe
    let fit: number;
    if (seated.length) fit = seated.reduce((acc, c) => acc + musicFit(a, c.prefGenres, c.loudnessPref), 0) / seated.length;
    else {
      const prefs = Object.entries(theme.genreBias).filter(([, v]) => (v ?? 0) >= 1.2).map(([g]) => g as Genre);
      fit = musicFit(a, prefs.length ? prefs : ['lofi'], 0.5);
    }
    let target = 8;
    if (!a.silent) target += 42 * fit + a.energy * 18;
    target += Math.min(24, seated.length * 2.6);
    if (s.setup.neon) target += 5;
    if (s.setup.disco) target += 3 + a.energy * 4;
    if (s.setup.doorOpen > 0.5) target += 4;
    if (hasUpgrade('mixer')) target += 5;
    if (hasUpgrade('decor')) target += 5;
    if (hasUpgrade('speakers')) target += 8 * a.bass;
    if (s.outage) target += s.acoustic ? 4 : -15;
    if (s.weather.rain > 0.3 && a.profile.ambient < 0.4) target -= 5;
    if (a.loudness > 0.72 && a.energy > 0.65 && crowd > 9) target += 16; // tipping into chaos
    target += sim.tempVibe;
    sim.tempVibe *= Math.pow(0.9, dMin);
    const vibe = clamp(s.vibe + (target - s.vibe) * Math.min(1, 0.08 * dMin));

    // ---------- heat
    const dh = heatDelta({
      loudness: a.loudness,
      bass: a.bass,
      crowd,
      minute: s.minute,
      doorOpen: s.setup.doorOpen,
      soundproof: hasUpgrade('soundproof'),
      plants: hasUpgrade('plants'),
      sensitivity: theme.noiseSensitivity,
      silent: a.silent,
    });
    let heat = clamp(s.heat + dh * dMin + sim.tempHeat);
    sim.tempHeat = 0;
    if (s.closing) heat = clamp(heat - dMin * 2);

    // ---------- satisfaction aggregate
    const sat = seated.length ? seated.reduce((acc, c) => acc + c.satisfaction, 0) / seated.length : s.satisfaction;

    // ---------- identity bookkeeping (for endings)
    const open = s.minute >= 30 && !s.closing;
    const ledger = { ...s.ledger };
    if (open && !a.silent) {
      if (a.commercial > 0.5) ledger.commercialMinutes += dMin;
      if (a.identity > 0.45) ledger.identityMinutes += dMin;
    }
    ledger.maxHeat = Math.max(ledger.maxHeat, heat);
    setG({ vibe, heat, satisfaction: sat, ledger });
  },
};
