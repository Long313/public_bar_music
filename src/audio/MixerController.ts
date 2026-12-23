import { AudioEngine } from './AudioEngine';
import { PRESET_MAP, presetToMix, type ChannelId, type ChannelParams, type MasterParams, type Styles } from './presets';
import { G, setG, toast } from '../stores/gameStore';

/** Single entry point so the store (UI + gameplay) and the Web Audio graph never diverge. */
export const MixerController = {
  applyPreset(id: string, announce = true) {
    const p = PRESET_MAP[id];
    if (!p) return;
    const mix = presetToMix(p, G().mix);
    setG((s) => ({ mix, setup: { ...s.setup, record: id } }));
    AudioEngine.setMix(mix, 1.2);
    if (announce) toast(`Đặt đĩa: ${p.name}`, 'info');
  },

  setChannel(id: ChannelId, p: Partial<ChannelParams>) {
    const mix = G().mix;
    const next = { ...mix, channels: { ...mix.channels, [id]: { ...mix.channels[id], ...p } } };
    setG({ mix: next });
    AudioEngine.setChannel(id, p);
  },

  setMaster(p: Partial<MasterParams>) {
    const mix = G().mix;
    setG({ mix: { ...mix, master: { ...mix.master, ...p } } });
    AudioEngine.setMaster(p);
  },

  setStyles(p: Partial<Styles>) {
    const mix = G().mix;
    const next = { ...mix, styles: { ...mix.styles, ...p } };
    setG({ mix: next });
    AudioEngine.setMix(next);
  },

  /** Re-sync the engine from the store (after load / new game). */
  sync() {
    AudioEngine.setMix(G().mix, 0.3);
  },
};
