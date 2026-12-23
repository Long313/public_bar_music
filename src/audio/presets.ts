export const CHANNELS = [
  { id: 'drums', name: 'Kick & Drums', short: 'DRUMS', color: '#D93434' },
  { id: 'bass', name: 'Bass', short: 'BASS', color: '#FF8A3D' },
  { id: 'guitar', name: 'Lo-fi Guitar', short: 'GUITAR', color: '#FFC857' },
  { id: 'synth', name: 'Ambient Synth', short: 'SYNTH', color: '#915BFF' },
  { id: 'radio', name: 'FM Radio Noise', short: 'RADIO', color: '#5FD3C6' },
  { id: 'traffic', name: 'Street Traffic', short: 'STREET', color: '#8FA3B8' },
  { id: 'rain', name: 'Rain', short: 'RAIN', color: '#6FA8FF' },
  { id: 'vinyl', name: 'Vinyl Crackle', short: 'VINYL', color: '#F5EBD8' },
] as const;

export type ChannelId = (typeof CHANNELS)[number]['id'];
export const CHANNEL_IDS = CHANNELS.map((c) => c.id) as ChannelId[];

export interface ChannelParams {
  volume: number; // 0..1
  mute: boolean;
  solo: boolean;
  pan: number; // -1..1
  lpf: number; // 0..1 (0 = 200Hz, 1 = open)
  hpf: number; // 0..1 (0 = open, 1 = 2kHz)
  reverb: number; // 0..1 send
}

export interface MasterParams {
  volume: number; // 0..1
  bass: number; // -12..12 dB
  mid: number;
  treble: number;
  bpm: number; // 60..140
  reverb: number; // 0..1 return
  delay: number; // 0..1
  distortion: number; // 0..1
}

export type DrumStyle = 'lofi' | 'house' | 'broken' | 'brush' | 'off';
export type BassStyle = 'mellow' | 'sub' | 'walk' | 'off';
export type GuitarStyle = 'arp' | 'strum' | 'sparse' | 'off';
export type SynthStyle = 'pad' | 'drone' | 'off';
export type Progression = 'coffee' | 'midnight' | 'dark' | 'zero' | 'rain';

export interface Styles {
  drums: DrumStyle;
  bass: BassStyle;
  guitar: GuitarStyle;
  synth: SynthStyle;
  progression: Progression;
  swing: number; // 0..1
}

export interface MixState {
  channels: Record<ChannelId, ChannelParams>;
  master: MasterParams;
  styles: Styles;
}

export interface MixPreset {
  id: string;
  name: string;
  desc: string;
  cover: [string, string];
  master: Partial<MasterParams>;
  channels: Partial<Record<ChannelId, Partial<ChannelParams>>>;
  styles: Styles;
}

export const defaultChannel = (): ChannelParams => ({ volume: 0, mute: false, solo: false, pan: 0, lpf: 1, hpf: 0, reverb: 0.15 });

export const PRESETS: MixPreset[] = [
  {
    id: 'vietnamese_coffee', name: 'Vietnamese Coffee', desc: 'Guitar mộc, trống lo-fi nhẹ, tiếng phố xa.', cover: ['#75452E', '#FFC857'],
    master: { volume: 0.62, bpm: 84, bass: 1, mid: 0, treble: -1, reverb: 0.3, delay: 0.1, distortion: 0 },
    channels: {
      drums: { volume: 0.48, lpf: 0.62 }, bass: { volume: 0.45 }, guitar: { volume: 0.7, reverb: 0.3, pan: -0.15 },
      synth: { volume: 0.2, pan: 0.2 }, traffic: { volume: 0.32 }, rain: { volume: 0.4 }, vinyl: { volume: 0.35 }, radio: { volume: 0 },
    },
    styles: { drums: 'lofi', bass: 'mellow', guitar: 'arp', synth: 'pad', progression: 'coffee', swing: 0.55 },
  },
  {
    id: 'rainy_sidewalk', name: 'Rainy Sidewalk', desc: 'Mưa, pad ấm, trống chổi lướt nhẹ.', cover: ['#19243A', '#6FA8FF'],
    master: { volume: 0.5, bpm: 72, bass: 0, mid: -1, treble: -2, reverb: 0.5, delay: 0.2, distortion: 0 },
    channels: {
      drums: { volume: 0.3, lpf: 0.5 }, bass: { volume: 0.35 }, guitar: { volume: 0.45, reverb: 0.45 }, synth: { volume: 0.6, reverb: 0.5 },
      traffic: { volume: 0.22 }, rain: { volume: 0.75 }, vinyl: { volume: 0.25 }, radio: { volume: 0 },
    },
    styles: { drums: 'brush', bass: 'mellow', guitar: 'sparse', synth: 'pad', progression: 'rain', swing: 0.4 },
  },
  {
    id: 'midnight_lofi', name: 'Midnight Lo-fi', desc: 'Boom-bap lừ đừ, bass ấm, tiếng rè đĩa.', cover: ['#12261C', '#A8FF60'],
    master: { volume: 0.6, bpm: 78, bass: 2, mid: 0, treble: -2, reverb: 0.32, delay: 0.15, distortion: 0.05 },
    channels: {
      drums: { volume: 0.62, lpf: 0.55 }, bass: { volume: 0.55 }, guitar: { volume: 0.5, lpf: 0.6, pan: 0.2 }, synth: { volume: 0.38 },
      traffic: { volume: 0.15 }, rain: { volume: 0.4 }, vinyl: { volume: 0.55 }, radio: { volume: 0.05 },
    },
    styles: { drums: 'lofi', bass: 'mellow', guitar: 'arp', synth: 'pad', progression: 'midnight', swing: 0.6 },
  },
  {
    id: 'underground_bass', name: 'Underground Bass', desc: 'Kick bốn nhịp, sub bass, tối và sâu.', cover: ['#101418', '#D93434'],
    master: { volume: 0.72, bpm: 124, bass: 5, mid: -1, treble: -2, reverb: 0.25, delay: 0.2, distortion: 0.12 },
    channels: {
      drums: { volume: 0.78, lpf: 0.8 }, bass: { volume: 0.8 }, guitar: { volume: 0 }, synth: { volume: 0.35, lpf: 0.45 },
      traffic: { volume: 0.12 }, rain: { volume: 0.3 }, vinyl: { volume: 0.1 }, radio: { volume: 0.22, hpf: 0.4 },
    },
    styles: { drums: 'house', bass: 'sub', guitar: 'off', synth: 'drone', progression: 'dark', swing: 0 },
  },
  {
    id: 'friday_night', name: 'Friday Night', desc: 'Sáng, đầy, bắt tai — dễ đông khách, dễ hòa tan.', cover: ['#915BFF', '#FFC857'],
    master: { volume: 0.78, bpm: 122, bass: 4, mid: 1, treble: 4, reverb: 0.2, delay: 0.12, distortion: 0.04 },
    channels: {
      drums: { volume: 0.82 }, bass: { volume: 0.72 }, guitar: { volume: 0.4 }, synth: { volume: 0.6 },
      traffic: { volume: 0.1 }, rain: { volume: 0.25 }, vinyl: { volume: 0 }, radio: { volume: 0 },
    },
    styles: { drums: 'house', bass: 'walk', guitar: 'strum', synth: 'pad', progression: 'zero', swing: 0 },
  },
  {
    id: 'broken_radio', name: 'Broken Radio', desc: 'Nhịp gãy, radio rè, delay vang vọng.', cover: ['#5FD3C6', '#101418'],
    master: { volume: 0.58, bpm: 92, bass: 1, mid: 2, treble: 0, reverb: 0.35, delay: 0.5, distortion: 0.3 },
    channels: {
      drums: { volume: 0.55, hpf: 0.15 }, bass: { volume: 0.5 }, guitar: { volume: 0.3, lpf: 0.5 }, synth: { volume: 0.3 },
      traffic: { volume: 0.2 }, rain: { volume: 0.3 }, vinyl: { volume: 0.45 }, radio: { volume: 0.7, pan: 0.3 },
    },
    styles: { drums: 'broken', bass: 'sub', guitar: 'sparse', synth: 'drone', progression: 'midnight', swing: 0.2 },
  },
  {
    id: 'silent_frequency', name: 'Silent Frequency', desc: 'Gần như im lặng. Hàng xóm sẽ cảm ơn bạn.', cover: ['#19243A', '#F5EBD8'],
    master: { volume: 0.32, bpm: 60, bass: -4, mid: 0, treble: -3, reverb: 0.6, delay: 0.2, distortion: 0 },
    channels: {
      drums: { volume: 0 }, bass: { volume: 0.15 }, guitar: { volume: 0.25, reverb: 0.5 }, synth: { volume: 0.55, reverb: 0.6 },
      traffic: { volume: 0.4 }, rain: { volume: 0.5 }, vinyl: { volume: 0.3 }, radio: { volume: 0.08 },
    },
    styles: { drums: 'off', bass: 'mellow', guitar: 'sparse', synth: 'drone', progression: 'rain', swing: 0 },
  },
  {
    id: 'frequency_zero', name: 'Frequency Zero', desc: '00:30. Pad mở, guitar thưa, radio thì thầm.', cover: ['#A8FF60', '#915BFF'],
    master: { volume: 0.5, bpm: 70, bass: 0, mid: 0, treble: -1, reverb: 0.65, delay: 0.3, distortion: 0 },
    channels: {
      drums: { volume: 0.2, lpf: 0.4 }, bass: { volume: 0.35 }, guitar: { volume: 0.55, reverb: 0.55 }, synth: { volume: 0.62, reverb: 0.6 },
      traffic: { volume: 0.18 }, rain: { volume: 0.45 }, vinyl: { volume: 0.4 }, radio: { volume: 0.25, hpf: 0.3 },
    },
    styles: { drums: 'brush', bass: 'mellow', guitar: 'arp', synth: 'pad', progression: 'zero', swing: 0.3 },
  },
];

export const PRESET_MAP = Object.fromEntries(PRESETS.map((p) => [p.id, p])) as Record<string, MixPreset>;

export function presetToMix(p: MixPreset, base?: MixState): MixState {
  const channels = {} as Record<ChannelId, ChannelParams>;
  for (const id of CHANNEL_IDS) {
    const prev = base?.channels[id];
    channels[id] = { ...defaultChannel(), ...(prev ? { mute: false, solo: false } : {}), ...p.channels[id] };
  }
  return {
    channels,
    master: { volume: 0.6, bass: 0, mid: 0, treble: 0, bpm: 84, reverb: 0.3, delay: 0.1, distortion: 0, ...p.master },
    styles: { ...p.styles },
  };
}

export const SILENT_MIX: MixState = (() => {
  const m = presetToMix(PRESETS[0]);
  m.master.volume = 0;
  return m;
})();
