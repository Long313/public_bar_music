import { G, setG, freshGame, defaultSettings, type GameState, toast } from '../stores/gameStore';
import type { Settings } from '../types';

export const SAVE_VERSION = 1;
const KEY = (slot: number) => `pbm_save_slot_${slot}`;
const SETTINGS_KEY = 'pbm_settings';
const LAST_KEY = 'pbm_last_slot';

const PERSIST: (keyof GameState)[] = [
  'seasonLength', 'day', 'minute', 'vibe', 'heat', 'satisfaction', 'reputation', 'money', 'energy', 'inventory', 'upgrades',
  'relationships', 'flags', 'dialogueHistory', 'eventHistory', 'dayHistory', 'negativeDays', 'identityScore', 'setup',
  'ledger', 'weather', 'mix', 'guestDJ', 'endingId', 'tutorialSeen',
];

export interface SaveFile {
  version: number;
  savedAt: number;
  slot: number;
  label: string;
  data: Partial<GameState>;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export const SaveSystem = {
  snapshot(slot: number): SaveFile {
    const s = G();
    const data: Partial<GameState> = {};
    for (const k of PERSIST) (data as Record<string, unknown>)[k] = JSON.parse(JSON.stringify(s[k]));
    // a save taken on the end-of-day report must reopen the report, never replay (and re-bill) the closed night
    if (s.phase === 'report') data.phase = 'report';
    return { version: SAVE_VERSION, savedAt: Date.now(), slot, label: `Ngày ${s.day}`, data };
  },

  save(slot = G().slot, silent = false): boolean {
    const st = storage();
    if (!st) return false;
    try {
      const f = this.snapshot(slot);
      st.setItem(KEY(slot), JSON.stringify(f));
      st.setItem(LAST_KEY, String(slot));
      setG({ lastSavedAt: Date.now() });
      if (!silent) toast(`Đã lưu vào ô ${slot + 1}`, 'good');
      return true;
    } catch (e) {
      console.warn('save failed', e);
      if (!silent) toast('Không lưu được (bộ nhớ trình duyệt bị chặn?)', 'bad');
      return false;
    }
  },

  read(slot: number): SaveFile | null {
    const st = storage();
    if (!st) return null;
    try {
      const raw = st.getItem(KEY(slot));
      if (!raw) return null;
      const f = JSON.parse(raw) as SaveFile;
      return f && f.version ? f : null;
    } catch {
      return null;
    }
  },

  list(): (SaveFile | null)[] {
    return [0, 1, 2].map((i) => this.read(i));
  },

  lastSlot(): number | null {
    const st = storage();
    const v = st?.getItem(LAST_KEY);
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return this.read(n) ? n : null;
  },

  /** Apply a save file on top of a fresh game (forward compatible with missing fields). */
  apply(f: SaveFile) {
    const base = freshGame(f.data.seasonLength ?? 28);
    const { phase: _phase, ...data } = f.data;
    void _phase;
    setG({ ...base, ...data, slot: f.slot, relationships: { ...base.relationships, ...(data.relationships ?? {}) } } as Partial<GameState>);
  },

  load(slot: number): boolean {
    const f = this.read(slot);
    if (!f) return false;
    this.apply(f);
    return true;
  },

  remove(slot: number) {
    storage()?.removeItem(KEY(slot));
  },

  exportJSON(slot = G().slot): string {
    const f = this.read(slot) ?? this.snapshot(slot);
    return JSON.stringify(f, null, 2);
  },

  importJSON(text: string, slot: number): boolean {
    try {
      const f = JSON.parse(text) as SaveFile;
      if (!f || typeof f !== 'object' || !f.data || typeof f.data.day !== 'number') throw new Error('invalid');
      f.slot = slot;
      storage()?.setItem(KEY(slot), JSON.stringify(f));
      return true;
    } catch {
      return false;
    }
  },

  saveSettings(s: Settings) {
    try {
      storage()?.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  },

  loadSettings(): Settings {
    try {
      const raw = storage()?.getItem(SETTINGS_KEY);
      if (raw) return { ...defaultSettings(), ...JSON.parse(raw), uiHidden: false };
    } catch {
      /* ignore */
    }
    return defaultSettings();
  },
};
