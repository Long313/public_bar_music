import { Color } from 'three';
import { LIGHT_PRESETS, type LightPreset } from '../data/world';

export interface LightingState {
  skyTop: Color;
  skyHorizon: Color;
  fog: Color;
  ambient: number;
  moon: number;
  moonColor: Color;
  interior: number;
  street: number;
  neon: number;
  purpleFill: number;
  exposure: number;
  label: string;
}

const tmpA = new Color();
const tmpB = new Color();

function lerpColor(a: string, b: string, t: number, out: Color) {
  tmpA.set(a);
  tmpB.set(b);
  return out.copy(tmpA).lerp(tmpB, t);
}

export function presetAt(minute: number): [LightPreset, LightPreset, number] {
  const P = LIGHT_PRESETS;
  if (minute <= P[0].t) return [P[0], P[0], 0];
  for (let i = 0; i < P.length - 1; i++) {
    if (minute >= P[i].t && minute <= P[i + 1].t) {
      const t = (minute - P[i].t) / (P[i + 1].t - P[i].t);
      return [P[i], P[i + 1], t * t * (3 - 2 * t)];
    }
  }
  const last = P[P.length - 1];
  return [last, last, 0];
}

export const LightingSystem = {
  state: {
    skyTop: new Color(), skyHorizon: new Color(), fog: new Color(), ambient: 0.4, moon: 0.5, moonColor: new Color(),
    interior: 1, street: 1, neon: 1, purpleFill: 1, exposure: 1, label: '',
  } as LightingState,

  /** Interpolates the six time-of-day presets and applies gameplay modifiers. */
  compute(minute: number, mods: { neonOn: boolean; outage: boolean; rain: number; closing?: boolean; override?: LightPreset }): LightingState {
    const [a, b, t] = mods.override ? [mods.override, mods.override, 0] : presetAt(minute);
    const s = this.state;
    lerpColor(a.sky[0], b.sky[0], t, s.skyTop);
    lerpColor(a.sky[1], b.sky[1], t, s.skyHorizon);
    lerpColor(a.fog, b.fog, t, s.fog);
    lerpColor(a.moonColor, b.moonColor, t, s.moonColor);
    const L = (x: number, y: number) => x + (y - x) * t;
    s.ambient = L(a.ambient, b.ambient);
    s.moon = L(a.moon, b.moon);
    s.interior = L(a.interior, b.interior);
    s.street = L(a.street, b.street);
    s.neon = mods.neonOn ? L(a.neonBoost, b.neonBoost) : 0;
    s.purpleFill = L(a.purpleFill, b.purpleFill);
    s.exposure = L(a.exposure, b.exposure);
    s.label = t < 0.5 ? a.label : b.label;
    if (mods.outage) {
      s.interior = 0.04;
      s.neon = 0;
    }
    if (mods.rain > 0) {
      s.moon *= 1 - mods.rain * 0.6;
      s.ambient *= 1 - mods.rain * 0.2;
      s.skyTop.lerp(tmpA.set('#141a26'), mods.rain * 0.6);
      s.skyHorizon.lerp(tmpA.set('#262c3a'), mods.rain * 0.6);
    }
    return s;
  },
};
