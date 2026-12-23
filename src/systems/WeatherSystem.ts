import { G, setG } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';
import { weekdayOf } from '../data/world';

const LABELS = (r: number) => (r < 0.08 ? 'Trời quang' : r < 0.35 ? 'Mưa lất phất' : r < 0.7 ? 'Mưa rào' : 'Mưa lớn');

export const WeatherSystem = {
  /** Roll tonight's base weather (Saigon rainy-season evenings). */
  planNight() {
    const wd = weekdayOf(G().day);
    const chance = wd === 0 || wd === 6 ? 0.35 : 0.22;
    const target = Math.random() < chance ? 0.25 + Math.random() * 0.4 : 0;
    setG({ weather: { rain: 0, target, label: LABELS(0) } });
  },

  startRain(intensity: number) {
    setG((s) => ({ weather: { ...s.weather, target: Math.max(s.weather.target, intensity) } }));
  },

  stopRain() {
    setG((s) => ({ weather: { ...s.weather, target: 0 } }));
  },

  minuteTick(dMin: number) {
    const s = G();
    const w = s.weather;
    // slow drift: rain eases off by itself
    let target = w.target;
    if (target > 0 && Math.random() < 0.012 * dMin) target = Math.max(0, target - 0.25);
    const rain = w.rain + (target - w.rain) * Math.min(1, 0.12 * dMin);
    const label = LABELS(rain);
    if (Math.abs(rain - w.rain) > 0.001 || target !== w.target || label !== w.label) setG({ weather: { rain, target, label } });
    AudioEngine.setEnvironment({ rain: Math.min(1, rain * 1.1) });
  },
};
