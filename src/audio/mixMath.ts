import type { Genre } from '../types';
import { CHANNEL_IDS, type ChannelId, type MixState } from './presets';

/** Effective post-mute/solo level of each channel (0..1). Pure: used by gameplay + tests. */
export function effectiveLevels(mix: MixState): Record<ChannelId, number> {
  const anySolo = CHANNEL_IDS.some((id) => mix.channels[id].solo);
  const out = {} as Record<ChannelId, number>;
  for (const id of CHANNEL_IDS) {
    const c = mix.channels[id];
    const audible = !c.mute && (!anySolo || c.solo);
    // filters reduce perceived energy
    const filt = (0.35 + 0.65 * c.lpf) * (1 - 0.55 * c.hpf);
    out[id] = audible ? c.volume * filt : 0;
  }
  return out;
}

export interface MixAnalysis {
  loudness: number; // 0..1 musical loudness heard on the street
  bass: number; // 0..1 low-frequency pressure (main driver of neighbour heat)
  energy: number; // 0..1 how "driving" the music is
  profile: Record<Genre, number>;
  silent: boolean;
  dominant: Genre;
  commercial: number; // 0..1
  identity: number; // 0..1 "bản sắc" of the shop (analog, textured, local)
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function analyzeMix(mix: MixState, opts: { speakersOn?: boolean; outage?: boolean } = {}): MixAnalysis {
  const L = effectiveLevels(mix);
  const m = mix.master;
  const s = mix.styles;
  const on = opts.speakersOn === false ? 0 : 1;
  const outageCap = opts.outage ? 0.45 : 1;
  const drumsOn = s.drums === 'off' ? 0 : L.drums;
  const bassOn = s.bass === 'off' ? 0 : L.bass;
  const guitarOn = s.guitar === 'off' ? 0 : L.guitar;
  const synthOn = s.synth === 'off' ? 0 : L.synth;
  const bassBoost = 1 + Math.max(-0.6, m.bass / 12) * 0.6;
  const trebleBoost = 1 + m.treble / 24;
  const dist = 1 + m.distortion * 0.35;

  const musical = 0.34 * drumsOn + 0.3 * bassOn + 0.16 * guitarOn + 0.12 * synthOn + 0.08 * L.radio;
  const loudness = clamp01(m.volume * musical * 1.9 * dist * (0.8 + 0.2 * bassBoost) * on * outageCap);
  const drumBass = s.drums === 'house' ? 0.55 : s.drums === 'lofi' ? 0.35 : s.drums === 'broken' ? 0.35 : 0.1;
  const bassStyle = s.bass === 'sub' ? 1.15 : s.bass === 'walk' ? 0.85 : 0.7;
  const bass = clamp01(m.volume * (0.62 * bassOn * bassStyle + drumBass * drumsOn) * bassBoost * 1.5 * on * outageCap);
  const tempo = clamp01((m.bpm - 60) / 70);
  const energy = clamp01(0.45 * drumsOn * (s.drums === 'house' ? 1.2 : s.drums === 'brush' ? 0.4 : 0.8) + 0.25 * bassOn + 0.4 * tempo * (drumsOn > 0.05 ? 1 : 0.3));
  const texture = clamp01(L.vinyl * 0.8 + L.radio * 0.9 + L.rain * 0.3);

  const lofiTempo = m.bpm >= 66 && m.bpm <= 96 ? 1 : 0.4;
  const profile: Record<Genre, number> = {
    lofi: clamp01((0.6 * guitarOn + 0.5 * (s.drums === 'lofi' || s.drums === 'brush' ? drumsOn : drumsOn * 0.2) + 0.35 * L.vinyl + 0.2 * synthOn) * lofiTempo * 1.2),
    ambient: clamp01(0.85 * synthOn * (s.synth === 'off' ? 0 : 1) + 0.35 * L.rain + 0.2 * m.reverb - 0.45 * drumsOn * (s.drums === 'house' ? 1 : 0.5)),
    bass: clamp01((0.75 * bassOn * bassStyle + 0.45 * (s.drums === 'house' ? drumsOn : drumsOn * 0.5)) * bassBoost),
    vinyl: clamp01(0.95 * L.vinyl + 0.25 * guitarOn - 0.2 * (m.treble > 3 ? 1 : 0)),
    experimental: clamp01(0.8 * L.radio + 0.5 * m.delay + 0.55 * m.distortion + (s.drums === 'broken' ? 0.35 * drumsOn : 0)),
    acoustic: clamp01(0.8 * guitarOn * (s.guitar === 'strum' || s.guitar === 'sparse' ? 1.15 : 0.9) - 0.4 * drumsOn * (s.drums === 'house' ? 1 : 0.4) - 0.3 * m.distortion),
    commercial: clamp01((0.55 * (s.drums === 'house' ? drumsOn : drumsOn * 0.3) + 0.25 * synthOn + 0.25 * bassOn) * (0.5 + tempo) * trebleBoost * (1 - texture * 0.85)),
  };
  let dominant: Genre = 'lofi';
  for (const g of Object.keys(profile) as Genre[]) if (profile[g] > profile[dominant]) dominant = g;
  const identity = clamp01(0.4 * profile.vinyl + 0.35 * profile.lofi + 0.3 * profile.acoustic + 0.3 * profile.experimental + 0.25 * profile.ambient - 0.6 * profile.commercial + 0.15);
  return {
    loudness,
    bass,
    energy,
    profile,
    silent: loudness < 0.04,
    dominant,
    commercial: profile.commercial,
    identity,
  };
}

/** How well the music suits a listener (0..1). */
export function musicFit(a: MixAnalysis, prefs: Genre[], loudnessPref: number): number {
  if (a.silent) return 0.15;
  const genreScore = prefs.length ? prefs.reduce((s, g) => s + a.profile[g], 0) / prefs.length : 0.5;
  const loudDiff = Math.abs(a.loudness - loudnessPref);
  const loudScore = 1 - Math.min(1, loudDiff * 1.6);
  return clamp01(0.62 * Math.min(1, genreScore * 1.25) + 0.38 * loudScore);
}

export const GENRE_VN: Record<Genre, string> = {
  lofi: 'Lo-fi',
  ambient: 'Ambient',
  bass: 'Bass nặng',
  vinyl: 'Vinyl / analog',
  experimental: 'Thử nghiệm',
  acoustic: 'Acoustic',
  commercial: 'Thương mại',
};
