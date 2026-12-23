import { G, setG, toast } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';
import { MixerController } from '../audio/MixerController';
import { sim } from './sim';
import { StaffSystem } from '../systems/StaffSystem';

/** Player actions shared by the 3D hotspots and the HUD. */
export const Actions = {
  toggleDoor() {
    const open = G().setup.doorOpen > 0.5 ? 0 : 1;
    setG((s) => ({ setup: { ...s.setup, doorOpen: open } }));
    sim.doorTarget = open;
    AudioEngine.sfxPlay('door');
  },
  setDoor(v: number) {
    setG((s) => ({ setup: { ...s.setup, doorOpen: Math.max(0, Math.min(1, v)) } }));
  },
  toggleNeon() {
    const v = !G().setup.neon;
    setG((s) => ({ setup: { ...s.setup, neon: v } }));
    AudioEngine.sfxPlay('neon');
  },
  toggleSpeakers() {
    const v = !G().setup.speakers;
    setG((s) => ({ setup: { ...s.setup, speakers: v } }));
    AudioEngine.setEnvironment({ speakers: v });
    AudioEngine.sfxPlay('click');
    if (v && !G().setup.record) toast('Loa đã bật. Nhớ chọn một đĩa nhạc!', 'info');
  },
  toggleFans() {
    const v = !G().setup.fans;
    setG((s) => ({ setup: { ...s.setup, fans: v } }));
    AudioEngine.setEnvironment({ fans: v && !sim.fanBroken });
    AudioEngine.sfxPlay('click');
  },
  toggleDisco() {
    const v = !G().setup.disco;
    setG((s) => ({ setup: { ...s.setup, disco: v } }));
    AudioEngine.sfxPlay('click');
  },
  chooseRecord(id: string) {
    MixerController.applyPreset(id);
    AudioEngine.sfxPlay('page');
  },
  cleanTable(seat: number) {
    if (!G().dirtyTables.includes(seat)) return;
    StaffSystem.queueClean(seat);
    toast('Long ra dọn bàn.', 'info');
  },
  cleanAll() {
    for (const seat of G().dirtyTables) StaffSystem.queueClean(seat);
  },
  shutdownAll() {
    setG((s) => ({ setup: { ...s.setup, speakers: false, neon: false, fans: false, disco: false } }));
    AudioEngine.setEnvironment({ speakers: false, fans: false });
    AudioEngine.sfxPlay('neon');
  },
};
